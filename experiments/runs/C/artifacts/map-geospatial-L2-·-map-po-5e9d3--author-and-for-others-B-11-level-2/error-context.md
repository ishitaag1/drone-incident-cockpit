# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: level-2\map-geospatial.spec.ts >> L2 · map positions against the simulator >> a marker is drawn exactly where it is stored, for its author and for others @B-11
- Location: tests\level-2\map-geospatial.spec.ts:73:3

# Error details

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: 1
Received: 0

Call Log:
- Timeout 3000ms exceeded while waiting on the predicate
```

# Page snapshot

```yaml
- generic [ref=e3]:
  - banner [ref=e4]:
    - generic [ref=e5]:
      - link "Incidents" [ref=e6] [cursor=pointer]:
        - /url: /incidents?lat=18.5613&lon=73.6944
      - text: / E2E 1210221734-2-1 Marker accuracy ended
    - generic [ref=e7]:
      - generic "Incident updates" [ref=e8]: updates live
      - generic "Socket connection" [ref=e9]: socket connected
      - link "Cockpit" [ref=e10] [cursor=pointer]:
        - /url: /
  - main [ref=e11]:
    - generic [ref=e12]:
      - generic [ref=e13]:
        - generic [ref=e14]:
          - heading "Incident" [level=2] [ref=e15]
          - paragraph [ref=e16]: Ended at 3:48:13 AM by Asha. Read-only.
          - generic [ref=e17]:
            - term [ref=e18]: ID
            - definition [ref=e19]: inc-460
            - term [ref=e20]: Started
            - definition [ref=e21]: 3:48:01 AM by Asha
            - term [ref=e22]: You
            - definition [ref=e23]: Asha (lead)
          - paragraph [ref=e24]: "Simplification: any participant may end the incident (no roles yet)."
        - generic [ref=e25]:
          - heading "Participants 2 present" [level=2] [ref=e26]:
            - generic [ref=e27]: Participants
            - generic [ref=e28]: 2 present
          - list [ref=e29]:
            - listitem [ref=e30]:
              - generic [ref=e31]:
                - generic [ref=e32]: Asha (you)
                - generic [ref=e33]: lead · joined 3:48:01 AM
              - generic [ref=e34]: online
            - listitem [ref=e35]:
              - generic [ref=e36]:
                - generic [ref=e37]: Ben
                - generic [ref=e38]: responder · joined 3:48:02 AM
              - generic [ref=e39]: online
        - generic [ref=e40]:
          - heading "Markers 1" [level=2] [ref=e41]:
            - generic [ref=e42]: Markers
            - generic [ref=e43]: "1"
          - list [ref=e44]:
            - listitem "Show on map" [ref=e45] [cursor=pointer]:
              - generic [ref=e46]:
                - generic [ref=e47]: Fence breach
                - generic [ref=e48]: You · 3:48:09 AM · 18.55974, 73.69140
        - generic [ref=e49]:
          - heading "Chat 0" [level=2] [ref=e50]:
            - generic [ref=e51]: Chat
            - generic [ref=e52]: "0"
          - list [ref=e53]:
            - listitem [ref=e54]: No messages yet.
          - paragraph [ref=e55]: The incident has ended. Chat is read-only.
        - generic [ref=e56]:
          - heading "History 5" [level=2] [ref=e57]:
            - generic [ref=e58]: History
            - generic [ref=e59]: "5"
          - list [ref=e60]:
            - listitem [ref=e61]:
              - generic "2026-12-10T22:18:01.543Z · event inc-460#1" [ref=e62]: 3:48:01 AM
              - generic [ref=e63]: Asha started “E2E 1210221734-2-1 Marker accuracy”
            - listitem [ref=e64]:
              - generic "2026-12-10T22:18:01.543Z · event inc-460#2" [ref=e65]: 3:48:01 AM
              - generic [ref=e66]: Asha joined as lead
            - listitem [ref=e67]:
              - generic "2026-12-10T22:18:02.635Z · event inc-460#3" [ref=e68]: 3:48:02 AM
              - generic [ref=e69]: Ben joined as responder
            - listitem [ref=e70]:
              - generic "2026-12-10T22:18:09.867Z · event inc-460#4" [ref=e71]: 3:48:09 AM
              - generic [ref=e72]: Asha marked “Fence breach” at 18.55974, 73.69140
            - listitem [ref=e73]:
              - generic "2026-12-10T22:18:13.244Z · event inc-460#5" [ref=e74]: 3:48:13 AM
              - generic [ref=e75]: Asha ended the incident
          - paragraph [ref=e76]: "Recorded: incident start and end, joins and leaves, markers, messages and drone alerts, in server order. Not recorded: telemetry, video, or brief disconnects. Direct messages you were not part of are not shown."
      - generic [ref=e78]:
        - group "Map view" [ref=e84]:
          - button "2D" [ref=e85] [cursor=pointer]
          - button "3D" [pressed] [ref=e86] [cursor=pointer]
        - generic [ref=e88]:
          - generic [ref=e89]: FPV · Drone 1
          - generic [ref=e90]: live
      - generic [ref=e92]:
        - generic [ref=e93]:
          - heading "Drones 4" [level=2] [ref=e94]:
            - generic [ref=e95]: Drones
            - generic [ref=e96]: "4"
          - list [ref=e97]:
            - listitem [ref=e98] [cursor=pointer]:
              - generic [ref=e99]:
                - generic [ref=e100]: Drone 1
                - generic [ref=e101]:
                  - text: updated just now
                  - generic [ref=e102]: · 100%
              - generic [ref=e103]:
                - generic [ref=e104]: standby
                - generic [ref=e105]: live
            - listitem [ref=e106] [cursor=pointer]:
              - generic [ref=e107]:
                - generic [ref=e108]: Drone 2
                - generic [ref=e109]:
                  - text: updated just now
                  - generic [ref=e110]: · 100%
              - generic [ref=e111]:
                - generic [ref=e112]: standby
                - generic [ref=e113]: live
            - listitem [ref=e114] [cursor=pointer]:
              - generic [ref=e115]:
                - generic [ref=e116]: Drone 3
                - generic [ref=e117]:
                  - text: updated just now
                  - generic [ref=e118]: · 100%
              - generic [ref=e119]:
                - generic [ref=e120]: standby
                - generic [ref=e121]: live
            - listitem [ref=e122] [cursor=pointer]:
              - generic [ref=e123]:
                - generic [ref=e124]: Drone 4
                - generic [ref=e125]:
                  - text: updated just now
                  - generic [ref=e126]: · 100%
              - generic [ref=e127]:
                - generic [ref=e128]: standby
                - generic [ref=e129]: live
          - paragraph [ref=e130]: "Assumption A5: every incident sees all simulator drones."
        - generic [ref=e131]:
          - heading "Drone 1 (drone-1) live" [level=2] [ref=e132]:
            - generic [ref=e133]:
              - text: Drone 1
              - generic [ref=e134]: (drone-1)
            - generic [ref=e135]: live
          - paragraph [ref=e136]: Last update 3:48:15 AM (just now)
          - generic [ref=e137]:
            - generic [ref=e138]:
              - term [ref=e139]: Flight status
              - definition [ref=e140]: standby
            - generic [ref=e141]:
              - term [ref=e142]: Battery
              - definition [ref=e143]: 100 %
            - generic [ref=e144]:
              - term [ref=e145]: Height above take-off
              - definition [ref=e146]: 0.0 m
            - generic [ref=e147]:
              - term [ref=e148]: Altitude ASL
              - definition [ref=e149]: 560.0 m
            - generic [ref=e150]:
              - term [ref=e151]: Horizontal speed
              - definition [ref=e152]: 0.0 m/s
            - generic [ref=e153]:
              - term [ref=e154]: Vertical speed
              - definition [ref=e155]: 0.0 m/s
            - generic [ref=e156]:
              - term [ref=e157]: Latitude
              - definition [ref=e158]: "18.561300"
            - generic [ref=e159]:
              - term [ref=e160]: Longitude
              - definition [ref=e161]: "73.694400"
            - generic [ref=e162]:
              - term [ref=e163]: Heading
              - definition [ref=e164]: 47 °
          - group [ref=e165]:
            - generic "All fields from the simulator" [ref=e166] [cursor=pointer]
```

# Test source

```ts
  1  | import { test, expect, expectNoUnexpectedProblems } from '../../src/support/fixtures.js';
  2  | import { api, type SimState } from '../../src/support/api.js';
  3  | import { metersBetween, metersToSegment } from '../../src/support/geo.js';
  4  | import { thresholds } from '../../src/support/thresholds.js';
  5  | import type { MapView } from '../../src/pages/workspace.js';
  6  | 
  7  | /**
  8  |  * Level 2 · Map and geospatial correctness.
  9  |  *
  10 |  * Truth: the simulator's own state (`GET /api/control/state`), in WGS-84 degrees.
  11 |  * Shown:  where the map has actually placed each drone entity, read back from Cesium and
  12 |  *         converted from Earth-centred Cartesian to WGS-84 degrees in the page.
  13 |  * Because truth keeps moving, each comparison is bracketed: truth sampled just before (A) and
  14 |  * just after (B) the map is read, and the drawn point must lie within tolerance of the path
  15 |  * A→B. Tolerances and why: see thresholds.ts.
  16 |  *
  17 |  * Blind spots: this reads the drawn entity's position, not screen pixels, so it cannot see a
  18 |  * camera or projection bug that draws the right coordinates in the wrong place on screen; and
  19 |  * only horizontal position is compared (heights depend on terrain, which falls back to flat).
  20 |  */
  21 | async function nextTick(prev: number): Promise<SimState> {
  22 |   let s = await api.simState();
  23 |   await expect.poll(async () => (s = await api.simState()).tick, { message: 'simulator advanced a tick' }).toBeGreaterThan(prev);
  24 |   return s;
  25 | }
  26 | 
  27 | async function compareDrawnToTruth(map: MapView, samples: number) {
  28 |   const report: string[] = [];
  29 |   let a = await api.simState();
  30 |   for (let i = 0; i < samples; i++) {
  31 |     const drawn = await map.drones();
  32 |     const b = await api.simState();
  33 |     for (const [id, truthA] of Object.entries(a.drones)) {
  34 |       const truthB = b.drones[id];
  35 |       const d = drawn.find((x) => x.id === id);
  36 |       expect(d, `${id} is drawn on the map`).toBeDefined();
  37 |       const moving = metersBetween(truthA, truthB) > 0.01 || truthA.status !== 'standby';
  38 |       const off = metersToSegment(d!, truthA, truthB);
  39 |       const tol = moving ? thresholds.mapToleranceM : thresholds.mapStationaryToleranceM;
  40 |       report.push(`${id} ${truthA.status} off=${off.toFixed(2)} m tol=${tol} m`);
  41 |       expect(off, `${id} (${truthA.status}) drawn ${off.toFixed(2)} m from where the simulator has it`).toBeLessThanOrEqual(tol);
  42 |     }
  43 |     a = await nextTick(b.tick);
  44 |   }
  45 |   return report;
  46 | }
  47 | 
  48 | test.describe('L2 · map positions against the simulator', () => {
  49 |   test('every drone is drawn where the simulator has it, including one in flight @B-06 @S-01', async ({ crew, sim }, testInfo) => {
  50 |     const { people } = await crew('Map accuracy', ['Asha']);
  51 |     const { actor, view } = people[0];
  52 |     await view.map.ready();
  53 |     await expect.poll(async () => (await view.map.drones()).length).toBe(Object.keys((await api.simState()).drones).length);
  54 | 
  55 |     await test.step('drones at their docks: drawn within 0.5 m', async () => {
  56 |       const r = await compareDrawnToTruth(view.map, 3);
  57 |       await testInfo.attach('map-standby.txt', { body: r.join('\n'), contentType: 'text/plain' });
  58 |     });
  59 | 
  60 |     await test.step('Drone 3 takes off and flies; every drone still drawn within tolerance', async () => {
  61 |       const dock = (await api.simState()).drones['drone-3'];
  62 |       await sim.takeoff('drone-3');
  63 |       await expect
  64 |         .poll(async () => metersBetween(dock, (await api.simState()).drones['drone-3']), { message: 'drone-3 has flown 30 m from its dock', timeout: 45_000 })
  65 |         .toBeGreaterThan(30);
  66 |       const r = await compareDrawnToTruth(view.map, 6);
  67 |       await testInfo.attach('map-flying.txt', { body: r.join('\n'), contentType: 'text/plain' });
  68 |     });
  69 | 
  70 |     expectNoUnexpectedProblems(actor);
  71 |   });
  72 | 
  73 |   test('a marker is drawn exactly where it is stored, for its author and for others @B-11', async ({ crew }) => {
  74 |     const { incidentId, get } = await crew('Marker accuracy', ['Asha', 'Ben']);
  75 |     const asha = get('Asha');
  76 |     const ben = get('Ben');
  77 |     await asha.view.markers.place('Fence breach', { x: 0.3, y: 0.6 });
  78 |     await expect(asha.view.markers.rows).toHaveCount(1);
  79 | 
  80 |     const stored = (await api.snapshot(incidentId, (await asha.actor.tokenFor(incidentId))!.token)).markers[0];
  81 |     for (const p of [asha, ben]) {
  82 |       await p.view.map.ready();
> 83 |       await expect.poll(async () => (await p.view.map.markers()).length, { timeout: thresholds.propagationMs }).toBe(1);
     |                                                                                                                 ^ Error: expect(received).toBe(expected) // Object.is equality
  84 |       const drawn = (await p.view.map.markers())[0];
  85 |       const off = metersBetween(drawn, stored.location);
  86 |       expect(off, `${p.actor.name}'s map draws the marker ${off.toFixed(3)} m from its stored position`).toBeLessThan(0.01);
  87 |       expect(drawn.label).toContain('Fence breach');
  88 |     }
  89 |     expectNoUnexpectedProblems(asha.actor, ben.actor);
  90 |   });
  91 | });
  92 | 
```