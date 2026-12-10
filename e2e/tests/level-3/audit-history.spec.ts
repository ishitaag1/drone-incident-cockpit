import { test, expect, expectNoUnexpectedProblems } from '../../src/support/fixtures.js';
import { api } from '../../src/support/api.js';

/**
 * Level 3 · Audit and history: after a realistic sequence of actions by three people, the
 * record lists every action exactly once, in order, with no gaps, credited to the right person,
 * with non-decreasing server times, and every person's view of it agrees with the server.
 * Only the event types the product implements are checked (see docs/architecture-proposal.md);
 * this does not claim the record captures anything else (e.g. drone commands or video changes).
 */
test('the record is complete, ordered, gap-free and correctly attributed for everyone @B-14 @B-21', async ({ crew }) => {
  const { incidentId, get } = await crew('Audit', ['Asha', 'Ben', 'Cara']);
  const [asha, ben, cara] = ['Asha', 'Ben', 'Cara'].map((n) => get(n));
  const id = async (p: typeof asha) => (await p.actor.tokenFor(incidentId))!.participantId;
  const who = { Asha: await id(asha), Ben: await id(ben), Cara: await id(cara) };

  await ben.view.chat.send('Ben here, on scene');
  await cara.view.markers.place('Water source');
  await asha.view.chat.send('Cara, take the north side', ['Cara']);
  await ben.view.leave();
  await expect(asha.view.presentCount).toHaveText('2 present');
  await cara.view.end();

  const expected: Array<[string, string]> = [
    ['incident.started', who.Asha],
    ['participant.joined', who.Asha],
    ['participant.joined', who.Ben],
    ['participant.joined', who.Cara],
    ['message.posted', who.Ben],
    ['marker.added', who.Cara],
    ['message.posted', who.Asha],
    ['participant.left', who.Ben],
    ['incident.ended', who.Cara],
  ];

  await test.step('the server record (read as Asha)', async () => {
    const events = await api.events(incidentId, (await asha.actor.tokenFor(incidentId))!.token);
    expect(events.map((e) => [e.type, e.actorId])).toEqual(expected);
    expect(events.map((e) => e.seq), 'sequence numbers 1..N, no gaps').toEqual(expected.map((_, i) => i + 1));
    // Event ids are derived as "<incident>#<seq>" (the product's eventId()); they must be unique.
    expect(new Set(events.map((e) => `${e.incidentId}#${e.seq}`)).size, 'unique event ids').toBe(events.length);
    for (let i = 1; i < events.length; i++) expect(events[i].at, `time of #${i + 1}`).toBeGreaterThanOrEqual(events[i - 1].at);
  });

  await test.step('Asha and Cara see that same record on screen, in the same order', async () => {
    for (const p of [asha, cara]) {
      await expect.poll(async () => (await p.view.history.list()).map((e) => [e.type, e.actorId])).toEqual(expected);
    }
    const a = await asha.view.history.list();
    const c = await cara.view.history.list();
    expect(c.map((e) => [e.seq, e.id, e.at])).toEqual(a.map((e) => [e.seq, e.id, e.at]));
    expect(a.map((e) => e.id), 'ids shown are the server ids').toEqual(a.map((e) => `${incidentId}#${e.seq}`));
    // Entries are written for people: each names who did it.
    expect(a.find((e) => e.type === 'marker.added')!.text).toContain('Cara');
    expect(a.find((e) => e.type === 'participant.left')!.text).toContain('Ben');
  });

  await test.step('Ben, who took part but left, can review the ended record; the private message stays hidden', async () => {
    await ben.view.open();
    await expect(ben.actor.page.getByTestId('incident-review-banner')).toBeVisible();
    // The private message (Asha → Cara, entry #7) is left out of Ben's view; his server record
    // keeps the slot as a hidden placeholder, so it has no gap.
    await expect.poll(async () => (await ben.view.history.list()).map((e) => e.type)).toEqual(expected.filter((_, i) => i !== 6).map(([t]) => t));
    const benRecord = await api.events(incidentId, (await ben.actor.tokenFor(incidentId))!.token);
    expect(benRecord.map((e) => e.type)).toEqual(expected.map(([t], i) => (i === 6 ? 'redacted' : t)));
    await expect(ben.actor.page.getByText('take the north side')).toHaveCount(0);
  });

  expectNoUnexpectedProblems(asha.actor, ben.actor, cara.actor);
});
