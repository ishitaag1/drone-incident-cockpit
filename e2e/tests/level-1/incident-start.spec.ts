import { test, expect, expectNoUnexpectedProblems } from '../../src/support/fixtures.js';
import { api } from '../../src/support/api.js';
import { LobbyPage } from '../../src/pages/lobby.js';
import { IncidentPage } from '../../src/pages/incident.js';

/**
 * Level 1 · Functional UI / end-to-end, one user.
 * Traces to B-01 (starting an incident) and B-07 (the incident itself is shown).
 */
test.describe('L1 · starting an incident', () => {
  test('a user starts an incident and lands in it as its only participant @B-01 @B-07', async ({ cast, cleanup, uniqueTitle }) => {
    const asha = await cast.open('Asha', { location: { latitude: 18.5613, longitude: 73.6944 } });
    const title = uniqueTitle('Warehouse fire');

    const lobby = new LobbyPage(asha);
    await lobby.open();
    const incidentId = await lobby.startIncident(title, 'Asha');
    cleanup.endAfterTest(incidentId, asha);
    const incident = new IncidentPage(asha, incidentId);

    await test.step('the incident page shows the incident, active, with Asha as lead', async () => {
      await incident.expectInWorkspace();
      await expect(incident.title).toHaveText(title);
      await expect(incident.status).toHaveText('active');
      await expect(incident.me).toHaveText('Asha (lead)');
      await expect(incident.presentCount).toHaveText('1 present');
      await expect(incident.updates).toHaveText('updates live');
      expect(await incident.visibleParticipants()).toEqual([{ name: 'Asha', isMe: true, presence: 'online' }]);
    });

    await test.step('the server holds the same incident and participant (authoritative check)', async () => {
      const session = await asha.tokenFor(incidentId);
      expect(session, 'the tab keeps a session for the incident').not.toBeNull();
      const snap = await api.snapshot(incidentId, session!.token);
      expect(snap.incident).toMatchObject({ id: incidentId, title, status: 'active', createdBy: session!.participantId });
      expect(snap.participants.map((p) => [p.name, p.role, p.presence])).toEqual([['Asha', 'lead', 'online']]);
    });

    await test.step('the lobby lists it as active with one person', async () => {
      await lobby.open();
      const row = lobby.row(incidentId);
      await expect(row).toContainText(title);
      await expect(row).toContainText('active');
      await expect(row).toContainText('1 person');
    });

    expectNoUnexpectedProblems(asha);
  });

  test('the start form refuses empty input and creates nothing @B-01', async ({ cast }) => {
    const asha = await cast.open('Asha');
    const before = (await api.incidents()).length;

    const lobby = new LobbyPage(asha);
    await lobby.open();
    asha.log('presses Start with an empty form');
    await asha.page.getByTestId('incident-start-submit').click();

    await expect(asha.page.getByText('Give the incident a title')).toBeVisible();
    await expect(asha.page).toHaveURL(/\/incidents(\?|$)/);
    expect((await api.incidents()).length, 'no incident was created').toBe(before);
    expectNoUnexpectedProblems(asha);
  });
});
