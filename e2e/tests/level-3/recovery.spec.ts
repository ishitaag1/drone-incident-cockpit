import { test, expect, expectNoUnexpectedProblems } from '../../src/support/fixtures.js';
import { thresholds } from '../../src/support/thresholds.js';

/**
 * Level 3 · Network disconnect, reconnect and recovery. Nothing sent while someone is
 * disconnected may be lost or duplicated, and the screen must say when it is not live.
 */
test.describe('L3 · recovery', () => {
  test('after the server kicks every connection, both reconnect and miss nothing @B-19', async ({ crew, faults }) => {
    const { get } = await crew('Kick', ['Asha', 'Ben']);
    const asha = get('Asha');
    const ben = get('Ben');
    await asha.view.chat.send('Before the drop');
    await expect(ben.view.chat.byText('Before the drop')).toHaveCount(1);

    await faults.inject({ kind: 'socket-kick' });
    await asha.view.chat.send('Right after the drop');
    await asha.view.markers.place('After the drop');

    for (const p of [asha, ben]) {
      await expect(p.view.updates).toHaveText('updates live', { timeout: 15_000 });
      await expect(p.view.chat.byText('Before the drop')).toHaveCount(1);
      await expect(p.view.chat.byText('Right after the drop')).toHaveCount(1, { timeout: thresholds.propagationMs + 5_000 });
      await expect(p.view.markers.rows).toHaveCount(1);
    }
    expect((await ben.view.chat.list()).map((m) => m.text)).toEqual(['Before the drop', 'Right after the drop']);
    for (const p of [asha, ben]) p.actor.expectRequestFailure(/socket\.io/);
    expectNoUnexpectedProblems(asha.actor, ben.actor);
  });

  test('a person who loses their network catches up on everything when it returns, exactly once @B-19 @B-15', async ({ crew }) => {
    const { get } = await crew('Offline', ['Asha', 'Ben'], { Ben: { tap: true, ownBrowser: true } });
    const asha = get('Asha');
    const ben = get('Ben');

    // Let the page finish loading first (map code included): this test is about catching up on
    // data. Losing the network *during* loading is a separate test below.
    await ben.view.map.ready();

    await test.step('Ben goes offline; his screen stops claiming live updates', async () => {
      ben.actor.log('loses network');
      await ben.actor.context.setOffline(true);
      ben.actor.tap!.cut();
      await expect(ben.view.updates).not.toHaveText('updates live', { timeout: 30_000 });
    });

    await test.step('meanwhile Asha posts two messages and a marker', async () => {
      await asha.view.chat.send('Missed message one');
      await asha.view.chat.send('Missed message two');
      await asha.view.markers.place('Missed marker');
      await expect(asha.view.markers.rows).toHaveCount(1);
    });

    await test.step('Ben tries to send while offline: it is not shown as sent', async () => {
      await ben.view.chat.send('Sent while offline');
      await expect(ben.view.chat.pending).toHaveCount(1);
      await expect(ben.view.chat.byText('Sent while offline')).toHaveCount(0);
    });

    await test.step('network returns: Ben has everything once, in order, and his message goes out once', async () => {
      ben.actor.log('network returns');
      ben.actor.tap!.restore();
      await ben.actor.context.setOffline(false);
      await expect(ben.view.updates).toHaveText('updates live', { timeout: 30_000 });
      await expect(ben.view.chat.byText('Sent while offline')).toHaveCount(1, { timeout: 30_000 });
      await expect(ben.view.chat.pending).toHaveCount(0);
      await expect(ben.view.markers.rows).toHaveCount(1);
      const texts = (await ben.view.chat.list()).map((m) => m.text);
      expect(texts.filter((t) => t.startsWith('Missed message'))).toEqual(['Missed message one', 'Missed message two']);
      expect(new Set(texts).size, 'no duplicates').toBe(texts.length);
      await expect(asha.view.chat.byText('Sent while offline')).toHaveCount(1, { timeout: thresholds.propagationMs });
    });

    // Requests failing while the network is off are the point of this test.
    ben.actor.expectRequestFailure(/localhost:40(00|10)|socket\.io|ERR_INTERNET_DISCONNECTED/);
    expectNoUnexpectedProblems(asha.actor, ben.actor);
  });

  test('if the map cannot load, the rest of the incident page still works @B-19 @B-07', async ({ crew, cast }) => {
    // User goal: a responder on a bad connection still sees people, chat and drones even if the
    // map's code fails to download. Reproduced deterministically by failing that one download.
    const { incidentId, get } = await crew('Map load failure', ['Asha']);
    const ben = await cast.open('Ben');
    ben.expectRequestFailure(/CesiumMap|cesium/i);
    await ben.page.route(/\/(CesiumMap|cesium)[^/]*\.(tsx|js)(\?|$)/i, (r) => r.abort('internetdisconnected'));
    const { IncidentPage } = await import('../../src/pages/incident.js');
    const view = new IncidentPage(ben, incidentId);
    await view.open();
    await view.join('Ben');

    await expect(view.title, 'incident header still shown').toBeVisible();
    await expect(ben.page.getByTestId('participant-list')).toBeVisible();
    await expect(ben.page.getByTestId('chat-panel')).toBeVisible();
    await expect(ben.page.getByTestId('incident-drone-list')).toBeVisible();
    await expect(ben.page.getByTestId('map-load-error'), 'the map area says it could not load').toBeVisible();
    await view.chat.send('Map is down for me');
    await expect(get('Asha').view.chat.byText('Map is down for me')).toHaveCount(1);

    await test.step('the network recovers and "Try again" brings the map back', async () => {
      await ben.page.unroute(/\/(CesiumMap|cesium)[^/]*\.(tsx|js)(\?|$)/i);
      await ben.page.getByTestId('map-load-retry').click();
      await expect(ben.page.getByTestId('map-load-error')).toHaveCount(0);
      await view.map.ready();
      await expect.poll(async () => (await view.map.drones()).length).toBeGreaterThan(0);
    });
  });
});
