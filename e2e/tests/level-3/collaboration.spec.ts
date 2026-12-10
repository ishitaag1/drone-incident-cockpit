import { test, expect, expectNoUnexpectedProblems } from '../../src/support/fixtures.js';
import { api, refusal } from '../../src/support/api.js';
import { thresholds } from '../../src/support/thresholds.js';

/**
 * Level 3 · Multi-user consistency for chat and markers, with privacy and incident isolation.
 * Three people share incident A; Dan is alone in incident B. Every item must reach exactly the
 * people it is meant for, once, in the same order everywhere, credited to its author.
 */
test('chat, private messages and markers reach exactly the right people, once, in one order @B-11 @B-12 @B-13', async ({ crew }) => {
  const a = await crew('Collab A', ['Asha', 'Ben', 'Cara']);
  const b = await crew('Collab B', ['Dan']);
  const [asha, ben, cara] = ['Asha', 'Ben', 'Cara'].map((n) => a.get(n));
  const dan = b.get('Dan');
  const ids = Object.fromEntries(await Promise.all(a.people.map(async (p) => [p.actor.name, (await p.actor.tokenFor(a.incidentId))!.participantId])));
  const wait = { timeout: thresholds.propagationMs };

  await asha.view.chat.send('Evacuate block C');
  await ben.view.chat.send('Asha, I have the keys to the store room', ['Asha']);
  await cara.view.markers.place('Assembly point');
  await cara.view.chat.send('Assembly point marked');

  await test.step('messages to everyone: each person sees them once, credited to the author', async () => {
    for (const p of [asha, ben, cara]) {
      await expect(p.view.chat.byText('Evacuate block C')).toHaveCount(1, wait);
      await expect(p.view.chat.byText('Assembly point marked')).toHaveCount(1, wait);
      await expect(p.view.chat.byText('Evacuate block C')).toHaveAttribute('data-author-id', ids.Asha);
    }
    await expect(ben.view.chat.byText('Evacuate block C').locator('.chat-author')).toHaveText('Asha');
  });

  await test.step('the private message reaches Asha and Ben only', async () => {
    await expect(asha.view.chat.byText('Asha, I have the keys to the store room')).toHaveCount(1, wait);
    await expect(ben.view.chat.byText('Asha, I have the keys to the store room')).toHaveCount(1);
    await expect(asha.view.chat.byText('Asha, I have the keys to the store room')).toHaveAttribute('data-direct', 'true');
    await expect(cara.view.chat.messages).toHaveCount(2); // the two public messages only
    await expect(cara.actor.page.getByText('store room')).toHaveCount(0);
    const caraRecord = JSON.stringify(await api.events(a.incidentId, (await cara.actor.tokenFor(a.incidentId))!.token));
    expect(caraRecord, 'the text never reaches Cara, not even in her copy of the record').not.toContain('store room');
  });

  await test.step('the marker is listed once for everyone, credited to Cara, at the same coordinates', async () => {
    const lists = await Promise.all([asha, ben, cara].map(async (p) => {
      await expect(p.view.markers.rows).toHaveCount(1, wait);
      return p.view.markers.list();
    }));
    expect(lists[0][0].authorId).toBe(ids.Cara);
    expect(lists[0][0].credit, 'Asha sees it credited to Cara').toBe('Cara');
    expect(lists[1]).toEqual(lists[0]);
    expect(lists[2].map((m) => [m.id, m.latitude, m.longitude])).toEqual(lists[0].map((m) => [m.id, m.latitude, m.longitude]));
    expect(lists[2][0].credit).toBe('You');
  });

  await test.step('everyone sees the public messages in the same order', async () => {
    const order = async (p: typeof asha) => (await p.view.chat.list()).filter((m) => !m.direct).map((m) => m.id);
    const ref = await order(asha);
    expect(await order(ben)).toEqual(ref);
    expect(await order(cara)).toEqual(ref);
  });

  await test.step('nothing leaks into incident B', async () => {
    await expect(dan.view.chat.messages).toHaveCount(0);
    await expect(dan.view.markers.rows).toHaveCount(0);
    await expect(dan.actor.page.getByText('Evacuate block C')).toHaveCount(0);
    const danToken = (await dan.actor.tokenFor(b.incidentId))!.token;
    expect(await refusal(api.snapshot(a.incidentId, danToken)), 'Dan reading incident A with his B token').toBeGreaterThanOrEqual(400);
  });

  expectNoUnexpectedProblems(asha.actor, ben.actor, cara.actor, dan.actor);
});
