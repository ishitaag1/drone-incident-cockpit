import { test, expect, expectNoUnexpectedProblems } from '../../src/support/fixtures.js';
import { api } from '../../src/support/api.js';

/**
 * Level 1 · Complete end-to-end incident workflow for one person:
 * start → look at a drone → post an update → mark a spot → end → review the record.
 */
test('one responder runs an incident from start to review @B-01 @B-08 @B-11 @B-12 @B-04 @B-16', async ({ crew }) => {
  const { incidentId, people } = await crew('Full workflow', ['Asha']);
  const { actor: asha, view } = people[0];

  await test.step('looks at Drone 2: details and video follow the selection', async () => {
    await view.drones.select('drone-2');
    await expect(asha.page.getByTestId('drone-detail-name')).toContainText('drone-2');
    await expect(asha.page.getByTestId('video-player')).toHaveAttribute('data-drone-id', 'drone-2');
  });

  await test.step('posts an update to everyone', async () => {
    await view.chat.send('Smoke visible from the north gate');
    await expect(view.chat.byText('Smoke visible from the north gate')).toHaveCount(1);
    await expect(view.chat.pending).toHaveCount(0);
  });

  await test.step('marks a spot on the map', async () => {
    await view.markers.place('North gate');
    await expect(view.markers.rows).toHaveCount(1);
    await expect(view.markers.rows.first()).toContainText('North gate');
  });

  await test.step('ends the incident; everything becomes read-only', async () => {
    await view.end();
    await expect(asha.page.getByTestId('incident-review-banner').or(asha.page.getByTestId('incident-ended')).first()).toBeVisible();
    await expect(view.chat.input).toHaveCount(0);
    await expect(asha.page.getByTestId('marker-place')).toHaveCount(0);
  });

  await test.step('the record shows the whole story in order', async () => {
    // The creator's own arrival is recorded as a join right after the start.
    await expect.poll(async () => (await view.history.list()).map((e) => e.type)).toEqual([
      'incident.started',
      'participant.joined',
      'message.posted',
      'marker.added',
      'incident.ended',
    ]);
    const s = await asha.tokenFor(incidentId);
    const shown = await view.history.list();
    expect(new Set(shown.map((e) => e.actorId)), 'every entry is credited to Asha').toEqual(new Set([s!.participantId]));
    const server = await api.events(incidentId, s!.token);
    expect(server.map((e) => [e.seq, e.type]), 'the server record matches what is shown').toEqual(shown.map((e) => [e.seq, e.type]));
  });

  expectNoUnexpectedProblems(asha);
});
