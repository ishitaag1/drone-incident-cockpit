import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { test, expect, expectNoUnexpectedProblems } from '../../src/support/fixtures.js';
import { api } from '../../src/support/api.js';
import { IncidentPage } from '../../src/pages/incident.js';

/**
 * Level 3 · State and persistence: refresh, leaving the page and coming back, joining late,
 * and (opt-in) a backend restart.
 */
const snapshotOf = async (v: IncidentPage) => ({
  chat: (await v.chat.list()).map((m) => [m.id, m.authorId, m.text]),
  markers: (await v.markers.list()).map((m) => [m.id, m.authorId, m.latitude, m.longitude]),
  history: (await v.history.list()).map((e) => [e.seq, e.type, e.actorId]),
});

test.describe('L3 · state and persistence', () => {
  test('refreshing, or leaving the page and coming back, keeps identity, chat, markers and history @B-14 @B-15', async ({ crew }) => {
    const { get } = await crew('Refresh', ['Asha', 'Ben']);
    const asha = get('Asha');
    const ben = get('Ben');
    await asha.view.chat.send('Perimeter set at 200 m');
    await asha.view.markers.place('Cordon');
    await expect(ben.view.markers.rows).toHaveCount(1);
    await expect(ben.view.chat.messages).toHaveCount(1);
    const before = await snapshotOf(ben.view);

    await test.step('Ben refreshes', async () => {
      await ben.view.reload();
      await ben.view.expectInWorkspace();
      await expect(ben.view.me).toHaveText('Ben (responder)');
      await expect.poll(() => snapshotOf(ben.view)).toEqual(before);
    });

    await test.step('Ben opens the cockpit, then comes back to the incident in the same tab', async () => {
      await ben.actor.page.goto('/', { waitUntil: 'domcontentloaded' });
      await ben.view.open();
      await ben.view.expectInWorkspace();
      await expect(ben.view.me).toHaveText('Ben (responder)');
      await expect.poll(() => snapshotOf(ben.view)).toEqual(before);
      await expect(asha.view.presentCount).toHaveText('2 present');
    });
    expectNoUnexpectedProblems(asha.actor, ben.actor);
  });

  test('someone joining late sees what happened before they arrived, except private messages @B-15', async ({ crew, cast }) => {
    const { incidentId, get } = await crew('Late join', ['Asha', 'Ben']);
    const asha = get('Asha');
    const ben = get('Ben');
    await asha.view.chat.send('Gas main shut off');
    await ben.view.chat.send('Only for Asha: smell near pump 3', ['Asha']);
    await asha.view.markers.place('Pump 3');
    await expect(ben.view.markers.rows).toHaveCount(1);

    const cara = await cast.open('Cara');
    const caraView = new IncidentPage(cara, incidentId);
    await caraView.open();
    await caraView.join('Cara');

    await expect(caraView.chat.byText('Gas main shut off')).toHaveCount(1);
    await expect(caraView.chat.messages).toHaveCount(1);
    await expect(cara.page.getByText('smell near pump 3')).toHaveCount(0);
    expect((await caraView.markers.list()).map((m) => m.id)).toEqual((await asha.view.markers.list()).map((m) => m.id));
    // Cara's history: every entry Asha sees except Ben's private message to Asha, which the
    // product leaves out for non-recipients. The server keeps the slot as a hidden placeholder,
    // so Cara's record has no sequence gap but carries none of its content.
    const ashaToken = (await asha.actor.tokenFor(incidentId))!.token;
    const caraToken = (await cara.tokenFor(incidentId))!.token;
    await expect.poll(async () => (await asha.view.history.list()).length).toBe((await api.events(incidentId, ashaToken)).length);
    const ashaHistory = await asha.view.history.list();
    const dmSeq = ashaHistory.filter((e) => e.type === 'message.posted')[1].seq; // Ben's private message
    await expect.poll(async () => (await caraView.history.list()).map((e) => e.seq)).toEqual(ashaHistory.filter((e) => e.seq !== dmSeq).map((e) => e.seq));
    const caraHistory = await caraView.history.list();
    const caraRecord = await api.events(incidentId, caraToken);
    expect(caraRecord.map((e) => e.seq), 'server record for Cara has no gap').toEqual(caraRecord.map((_, i) => i + 1));
    expect(caraRecord.find((e) => e.seq === dmSeq)?.type, 'the private message is a placeholder for Cara').toBe('redacted');
    expect(JSON.stringify(caraRecord)).not.toContain('pump 3');
    expect(JSON.stringify(caraHistory)).not.toContain('pump 3');
    expectNoUnexpectedProblems(asha.actor, ben.actor, cara);
  });

  test('history survives a backend restart (opt-in: E2E_ALLOW_RESTART=1) @B-14 @B-21', async ({ crew }) => {
    test.skip(process.env.E2E_ALLOW_RESTART !== '1', 'Restarts the backend container; run with E2E_ALLOW_RESTART=1');
    test.setTimeout(180_000);
    const { incidentId, get } = await crew('Restart', ['Asha']);
    const asha = get('Asha');
    await asha.view.chat.send('Before the restart');
    await asha.view.markers.place('Kept');
    const token = (await asha.actor.tokenFor(incidentId))!.token;
    const before = await api.events(incidentId, token);

    asha.actor.log('restarts the backend container');
    execFileSync('docker', ['compose', 'restart', 'backend'], { cwd: resolve(process.cwd(), '..'), stdio: 'pipe', timeout: 120_000 });
    await expect.poll(async () => (await api.health().catch(() => null))?.status, { timeout: 60_000 }).toBe('ok');

    expect((await api.events(incidentId, token)).map((e) => [e.seq, e.type, e.actorId, e.at])).toEqual(before.map((e) => [e.seq, e.type, e.actorId, e.at]));
    await asha.view.reload();
    await asha.view.expectInWorkspace();
    await expect(asha.view.chat.byText('Before the restart')).toHaveCount(1);
    await expect(asha.view.markers.rows).toHaveCount(1);
    // The backend going away mid-test produces failed requests; those are the point of this test.
    asha.actor.expectRequestFailure(/localhost:4000/);
    expectNoUnexpectedProblems(asha.actor);
  });
});
