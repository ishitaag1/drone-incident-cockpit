import { test, expect, expectNoUnexpectedProblems } from '../../src/support/fixtures.js';
import { api, type SimState } from '../../src/support/api.js';
import { metersBetween, metersToSegment } from '../../src/support/geo.js';
import { thresholds } from '../../src/support/thresholds.js';
import type { MapView } from '../../src/pages/workspace.js';

/**
 * Level 2 · Map and geospatial correctness.
 *
 * Truth: the simulator's own state (`GET /api/control/state`), in WGS-84 degrees.
 * Shown:  where the map has actually placed each drone entity, read back from Cesium and
 *         converted from Earth-centred Cartesian to WGS-84 degrees in the page.
 * Because truth keeps moving, each comparison is bracketed: truth sampled just before (A) and
 * just after (B) the map is read, and the drawn point must lie within tolerance of the path
 * A→B. Tolerances and why: see thresholds.ts.
 *
 * Blind spots: this reads the drawn entity's position, not screen pixels, so it cannot see a
 * camera or projection bug that draws the right coordinates in the wrong place on screen; and
 * only horizontal position is compared (heights depend on terrain, which falls back to flat).
 */
async function nextTick(prev: number): Promise<SimState> {
  let s = await api.simState();
  await expect.poll(async () => (s = await api.simState()).tick, { message: 'simulator advanced a tick' }).toBeGreaterThan(prev);
  return s;
}

async function compareDrawnToTruth(map: MapView, samples: number) {
  const report: string[] = [];
  let a = await api.simState();
  for (let i = 0; i < samples; i++) {
    const drawn = await map.drones();
    const b = await api.simState();
    for (const [id, truthA] of Object.entries(a.drones)) {
      const truthB = b.drones[id];
      const d = drawn.find((x) => x.id === id);
      expect(d, `${id} is drawn on the map`).toBeDefined();
      const moving = metersBetween(truthA, truthB) > 0.01 || truthA.status !== 'standby';
      const off = metersToSegment(d!, truthA, truthB);
      const tol = moving ? thresholds.mapToleranceM : thresholds.mapStationaryToleranceM;
      report.push(`${id} ${truthA.status} off=${off.toFixed(2)} m tol=${tol} m`);
      expect(off, `${id} (${truthA.status}) drawn ${off.toFixed(2)} m from where the simulator has it`).toBeLessThanOrEqual(tol);
    }
    a = await nextTick(b.tick);
  }
  return report;
}

test.describe('L2 · map positions against the simulator', () => {
  test('every drone is drawn where the simulator has it, including one in flight @B-06 @S-01', async ({ crew, sim }, testInfo) => {
    const { people } = await crew('Map accuracy', ['Asha']);
    const { actor, view } = people[0];
    await view.map.ready();
    await expect.poll(async () => (await view.map.drones()).length).toBe(Object.keys((await api.simState()).drones).length);

    await test.step('drones at their docks: drawn within 0.5 m', async () => {
      const r = await compareDrawnToTruth(view.map, 3);
      await testInfo.attach('map-standby.txt', { body: r.join('\n'), contentType: 'text/plain' });
    });

    await test.step('Drone 3 takes off and flies; every drone still drawn within tolerance', async () => {
      const dock = (await api.simState()).drones['drone-3'];
      await sim.takeoff('drone-3');
      await expect
        .poll(async () => metersBetween(dock, (await api.simState()).drones['drone-3']), { message: 'drone-3 has flown 30 m from its dock', timeout: 45_000 })
        .toBeGreaterThan(30);
      const r = await compareDrawnToTruth(view.map, 6);
      await testInfo.attach('map-flying.txt', { body: r.join('\n'), contentType: 'text/plain' });
    });

    expectNoUnexpectedProblems(actor);
  });

  test('a marker is drawn exactly where it is stored, for its author and for others @B-11', async ({ crew }) => {
    const { incidentId, get } = await crew('Marker accuracy', ['Asha', 'Ben']);
    const asha = get('Asha');
    const ben = get('Ben');
    await asha.view.markers.place('Fence breach', { x: 0.3, y: 0.6 });
    await expect(asha.view.markers.rows).toHaveCount(1);

    const stored = (await api.snapshot(incidentId, (await asha.actor.tokenFor(incidentId))!.token)).markers[0];
    for (const p of [asha, ben]) {
      await p.view.map.ready();
      await expect.poll(async () => (await p.view.map.markers()).length, { timeout: thresholds.propagationMs }).toBe(1);
      const drawn = (await p.view.map.markers())[0];
      const off = metersBetween(drawn, stored.location);
      expect(off, `${p.actor.name}'s map draws the marker ${off.toFixed(3)} m from its stored position`).toBeLessThan(0.01);
      expect(drawn.label).toContain('Fence breach');
    }
    expectNoUnexpectedProblems(asha.actor, ben.actor);
  });
});
