import { test, expect, expectNoUnexpectedProblems } from '../../src/support/fixtures.js';
import { api } from '../../src/support/api.js';
import { LobbyPage } from '../../src/pages/lobby.js';
import { IncidentPage, type VisibleParticipant } from '../../src/pages/incident.js';
import { thresholds } from '../../src/support/thresholds.js';

/**
 * Level 3 · Real-time and multi-user, State and persistence.
 * Two people in two isolated browser contexts. Traces to B-02 (joining), B-05 (participants
 * in the shared picture: list part only) and B-07.
 */

/** How long a change may take to reach the other person (B-02 assumption, see thresholds.ts). */
const PROPAGATION_MS = thresholds.propagationMs;

const sortByName = (ps: VisibleParticipant[]) => [...ps].sort((a, b) => a.name.localeCompare(b.name));

test.describe('L3 · joining an incident with two people', () => {
  test('a second person joins; both see the same incident and both participants, once each @B-02 @B-05 @B-07', async ({ cast, cleanup, uniqueTitle }) => {
    const asha = await cast.open('Asha', { location: { latitude: 18.5613, longitude: 73.6944 } });
    const ben = await cast.open('Ben', { location: { latitude: 18.5701, longitude: 73.7012 } });
    const title = uniqueTitle('Chemical spill');

    const ashaLobby = new LobbyPage(asha);
    await ashaLobby.open();
    const incidentId = await ashaLobby.startIncident(title, 'Asha');
    cleanup.endAfterTest(incidentId, asha);
    const ashaView = new IncidentPage(asha, incidentId);
    await ashaView.expectInWorkspace();

    const benView = new IncidentPage(ben, incidentId);
    await test.step('Ben finds the incident in the lobby and joins (impatient triple click)', async () => {
      const benLobby = new LobbyPage(ben);
      await benLobby.open();
      const row = benLobby.row(incidentId);
      await expect(row).toContainText(title);
      ben.log('clicks Join in the lobby');
      await row.getByRole('link', { name: 'Join' }).click();
      await benView.join('Ben', 3);
    });

    await test.step('both see the same incident', async () => {
      for (const view of [ashaView, benView]) {
        await expect(view.title).toHaveText(title);
        await expect(view.status).toHaveText('active');
        await expect(view.updates).toHaveText('updates live');
      }
      await expect(ashaView.me).toHaveText('Asha (lead)');
      await expect(benView.me).toHaveText('Ben (responder)');
    });

    await test.step(`both see Asha and Ben online, each once, within ${PROPAGATION_MS / 1000} s`, async () => {
      await expect(ashaView.presentCount).toHaveText('2 present', { timeout: PROPAGATION_MS });
      await expect(benView.presentCount).toHaveText('2 present', { timeout: PROPAGATION_MS });
      expect(sortByName(await ashaView.visibleParticipants())).toEqual([
        { name: 'Asha', isMe: true, presence: 'online' },
        { name: 'Ben', isMe: false, presence: 'online' },
      ]);
      expect(sortByName(await benView.visibleParticipants())).toEqual([
        { name: 'Asha', isMe: false, presence: 'online' },
        { name: 'Ben', isMe: true, presence: 'online' },
      ]);
    });

    await test.step('the server agrees: exactly two participants, Ben added once despite three clicks', async () => {
      const session = await ben.tokenFor(incidentId);
      expect(session).not.toBeNull();
      const snap = await api.snapshot(incidentId, session!.token);
      expect(snap.participants.map((p) => `${p.name}:${p.role}:${p.presence}`).sort()).toEqual(['Asha:lead:online', 'Ben:responder:online']);
    });

    await test.step('Ben reloads and is still Ben; nobody is added', async () => {
      await benView.reload();
      await benView.expectInWorkspace();
      await expect(benView.me).toHaveText('Ben (responder)');
      await expect(benView.presentCount).toHaveText('2 present');
      // The reload's requests have completed (workspace shown), so any wrongly added participant
      // would already be on the server: check there rather than waiting for it to show up.
      const session = await ben.tokenFor(incidentId);
      const snap = await api.snapshot(incidentId, session!.token);
      expect(snap.participants).toHaveLength(2);
      expect(snap.participants.find((p) => p.id === session!.participantId)?.name).toBe('Ben');
      await expect(ashaView.presentCount).toHaveText('2 present');
    });

    expectNoUnexpectedProblems(asha, ben);
  });
});
