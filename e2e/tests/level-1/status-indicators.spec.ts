import { test, expect, expectNoUnexpectedProblems } from '../../src/support/fixtures.js';
import { api } from '../../src/support/api.js';
import { sampleVideo } from '../../src/support/video-probe.js';

/**
 * Level 1 · Visual UI sanity: the important status indicators are there and say the right
 * thing on a healthy system. Not pixel comparisons: each indicator is checked for its meaning
 * (text and state attribute) against what the backend reports.
 */
test.describe('L1 · status indicators on a healthy system', () => {
  test('the workspace shows incident, connection, drones, map and video as healthy @B-07 @B-09', async ({ crew }) => {
    // User goal: on opening an incident, see at a glance that everything is live.
    const { people, title } = await crew('Status check', ['Asha']);
    const { actor: asha, view } = people[0];
    const sim = await api.simState();
    const simDrones = Object.keys(sim.drones).sort();

    await test.step('incident header: title, status, live updates', async () => {
      await expect(view.title).toHaveText(title);
      await expect(view.status).toHaveText('active');
      await expect(view.updates).toHaveText('updates live');
    });

    await test.step('every simulator drone is listed once, each marked live', async () => {
      await expect.poll(() => view.drones.ids().then((ids) => [...ids].sort())).toEqual(simDrones);
      await expect.poll(() => view.drones.freshness()).toEqual(Object.fromEntries(simDrones.map((id) => [id, 'live'])));
      for (const id of simDrones) await expect(view.drones.row(id).locator('.freshness')).toHaveText('live');
      await expect(view.drones.linkWarning).toHaveCount(0);
    });

    await test.step('the map is on screen and has drawn every drone', async () => {
      await expect(view.map.canvas).toBeVisible();
      await view.map.ready();
      await expect.poll(async () => (await view.map.drones()).map((d) => d.id).sort()).toEqual(simDrones);
    });

    await test.step('the video tile says live, and frames really are arriving', async () => {
      await view.drones.select(simDrones[0]);
      await expect(view.videoState).toHaveText('live', { timeout: 15_000 });
      const v = await sampleVideo(asha.page);
      expect(v, 'video element plays the selected drone').toMatchObject({ present: true, droneId: simDrones[0] });
      expect(v.framesPresented, 'new frames presented during the 1.5 s window').toBeGreaterThan(5);
    });

    expectNoUnexpectedProblems(asha);
  });

  test('the original cockpit still shows socket connected, four drones and live video @B-22', async ({ cast }) => {
    // User goal: the starter Cockpit keeps working next to the new incident pages.
    const pilot = await cast.open('Pilot');
    const sim = await api.simState();
    await pilot.page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(pilot.page.getByTestId('socket-status')).toContainText(/connected/i);
    await expect(pilot.page.locator('[data-testid^="device-row-drone-"]')).toHaveCount(Object.keys(sim.drones).length);
    await expect(pilot.page.getByTestId('video-state')).toHaveText('live', { timeout: 15_000 });
    expectNoUnexpectedProblems(pilot);
  });
});
