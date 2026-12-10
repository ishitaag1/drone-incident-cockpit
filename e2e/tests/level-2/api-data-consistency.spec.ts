import { test, expect, expectNoUnexpectedProblems } from '../../src/support/fixtures.js';
import { api } from '../../src/support/api.js';
import { LobbyPage } from '../../src/pages/lobby.js';

/**
 * Level 2 · API and data consistency: every list a person sees (lobby, participants, chat,
 * markers, history) holds exactly what the server's records hold for that person: same ids,
 * same authors, same coordinates, same order. Source of truth: the backend's HTTP API, read
 * with that person's own token.
 */
test('what Ben sees matches the server record, item for item @B-01 @B-11 @B-12 @B-14', async ({ crew }) => {
  const { incidentId, title, get } = await crew('Data consistency', ['Asha', 'Ben']);
  const asha = get('Asha');
  const ben = get('Ben');

  await asha.view.chat.send('Water tanker arriving at gate 2');
  await asha.view.markers.place('Tanker staging');
  await ben.view.chat.send('Copy, clearing the road');
  await expect(ben.view.chat.messages).toHaveCount(2);
  await expect(ben.view.markers.rows).toHaveCount(1);

  const token = (await ben.actor.tokenFor(incidentId))!.token;
  const snap = await api.snapshot(incidentId, token);
  const names = new Map(snap.participants.map((p) => [p.id, p.name]));

  await test.step('participants', async () => {
    const shown = (await ben.view.visibleParticipants()).map((p) => p.name).sort();
    expect(shown).toEqual(snap.participants.map((p) => p.name).sort());
  });

  await test.step('chat: ids, authors, text and order', async () => {
    const shown = await ben.view.chat.list();
    expect(shown.map((m) => [m.id, m.authorId, m.text])).toEqual(snap.messages.map((m) => [m.id, m.authorId, m.text]));
    // Attribution as displayed: the author's name, or "You" for Ben's own.
    expect(shown.map((m) => m.author)).toEqual(snap.messages.map((m) => (m.authorId === snap.participants.find((p) => p.name === 'Ben')!.id ? 'You' : names.get(m.authorId))));
  });

  await test.step('markers: id, author, label and exact coordinates', async () => {
    const shown = await ben.view.markers.list();
    const live = snap.markers.filter((m) => m.removedAt === null);
    expect(shown.map((m) => [m.id, m.authorId, m.label, m.latitude, m.longitude])).toEqual(
      live.map((m) => [m.id, m.authorId, m.label ?? 'Marker', m.location.latitude, m.location.longitude]),
    );
    expect(shown[0].credit).toBe('Asha');
  });

  await test.step('history: same events, same sequence numbers, same actors', async () => {
    const events = await api.events(incidentId, token);
    await expect.poll(async () => (await ben.view.history.list()).length).toBe(events.length);
    const shown = await ben.view.history.list();
    expect(shown.map((e) => [e.seq, e.type, e.actorId || null, e.at])).toEqual(events.map((e) => [e.seq, e.type, e.actorId, e.at]));
  });

  await test.step('lobby summary', async () => {
    const summary = (await api.incidents()).find((i) => i.id === incidentId)!;
    const lobby = new LobbyPage(ben.actor);
    await lobby.open();
    await expect(lobby.row(incidentId)).toContainText(title);
    await expect(lobby.row(incidentId)).toContainText(summary.status);
    await expect(lobby.row(incidentId)).toContainText(`${summary.participantCount} people`);
  });

  expectNoUnexpectedProblems(asha.actor, ben.actor);
});
