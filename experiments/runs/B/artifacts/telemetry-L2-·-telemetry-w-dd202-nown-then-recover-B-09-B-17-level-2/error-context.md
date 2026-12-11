# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: level-2\telemetry.spec.ts >> L2 · telemetry >> when updates stop arriving, drones go delayed then stale, values marked last known, then recover @B-09 @B-17
- Location: tests\level-2\telemetry.spec.ts:57:3

# Error details

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: true
Received: false

Call Log:
- Timeout 3500ms exceeded while waiting on the predicate
```

# Page snapshot

```yaml
- generic [ref=e3]:
  - banner [ref=e4]:
    - generic [ref=e5]:
      - link "Incidents" [ref=e6] [cursor=pointer]:
        - /url: /incidents?lat=18.5613&lon=73.6944
      - text: / E2E 1210220753-1-1 Telemetry stale ended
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
          - paragraph [ref=e16]: Ended at 3:38:54 AM by Asha. Read-only.
          - generic [ref=e17]:
            - term [ref=e18]: ID
            - definition [ref=e19]: inc-423
            - term [ref=e20]: Started
            - definition [ref=e21]: 3:38:48 AM by Asha
            - term [ref=e22]: You
            - definition [ref=e23]: Asha (lead)
          - paragraph [ref=e24]: "Simplification: any participant may end the incident (no roles yet)."
        - generic [ref=e25]:
          - heading "Participants 1 present" [level=2] [ref=e26]:
            - generic [ref=e27]: Participants
            - generic [ref=e28]: 1 present
          - list [ref=e29]:
            - listitem [ref=e30]:
              - generic [ref=e31]:
                - generic [ref=e32]: Asha (you)
                - generic [ref=e33]: lead · joined 3:38:48 AM
              - generic [ref=e34]: online
        - generic [ref=e35]:
          - heading "Markers 0" [level=2] [ref=e36]:
            - generic [ref=e37]: Markers
            - generic [ref=e38]: "0"
          - list [ref=e39]:
            - listitem [ref=e40]: No markers yet.
        - generic [ref=e41]:
          - heading "Chat 0" [level=2] [ref=e42]:
            - generic [ref=e43]: Chat
            - generic [ref=e44]: "0"
          - list [ref=e45]:
            - listitem [ref=e46]: No messages yet.
          - paragraph [ref=e47]: The incident has ended. Chat is read-only.
        - generic [ref=e48]:
          - heading "History 3" [level=2] [ref=e49]:
            - generic [ref=e50]: History
            - generic [ref=e51]: "3"
          - list [ref=e52]:
            - listitem [ref=e53]:
              - generic "2026-12-10T22:08:48.629Z · event inc-423#1" [ref=e54]: 3:38:48 AM
              - generic [ref=e55]: Asha started “E2E 1210220753-1-1 Telemetry stale”
            - listitem [ref=e56]:
              - generic "2026-12-10T22:08:48.629Z · event inc-423#2" [ref=e57]: 3:38:48 AM
              - generic [ref=e58]: Asha joined as lead
            - listitem [ref=e59]:
              - generic "2026-12-10T22:08:54.569Z · event inc-423#3" [ref=e60]: 3:38:54 AM
              - generic [ref=e61]: Asha ended the incident
          - paragraph [ref=e62]: "Recorded: incident start and end, joins and leaves, markers, messages and drone alerts, in server order. Not recorded: telemetry, video, or brief disconnects. Direct messages you were not part of are not shown."
      - generic [ref=e64]:
        - group "Map view" [ref=e70]:
          - button "2D" [ref=e71] [cursor=pointer]
          - button "3D" [pressed] [ref=e72] [cursor=pointer]
        - generic [ref=e74]:
          - generic [ref=e75]: FPV · Drone 1
          - generic [ref=e76]: live
      - generic [ref=e78]:
        - generic [ref=e79]:
          - heading "Drones 4" [level=2] [ref=e80]:
            - generic [ref=e81]: Drones
            - generic [ref=e82]: "4"
          - list [ref=e83]:
            - listitem [ref=e84] [cursor=pointer]:
              - generic [ref=e85]:
                - generic [ref=e86]: Drone 1
                - generic [ref=e87]:
                  - text: updated just now
                  - generic [ref=e88]: · 100%
              - generic [ref=e89]:
                - generic [ref=e90]: standby
                - generic [ref=e91]: live
            - listitem [ref=e92] [cursor=pointer]:
              - generic [ref=e93]:
                - generic [ref=e94]: Drone 2
                - generic [ref=e95]:
                  - text: updated just now
                  - generic [ref=e96]: · 100%
              - generic [ref=e97]:
                - generic [ref=e98]: standby
                - generic [ref=e99]: live
            - listitem [ref=e100] [cursor=pointer]:
              - generic [ref=e101]:
                - generic [ref=e102]: Drone 3
                - generic [ref=e103]:
                  - text: updated just now
                  - generic [ref=e104]: · 100%
              - generic [ref=e105]:
                - generic [ref=e106]: standby
                - generic [ref=e107]: live
            - listitem [ref=e108] [cursor=pointer]:
              - generic [ref=e109]:
                - generic [ref=e110]: Drone 4
                - generic [ref=e111]:
                  - text: updated just now
                  - generic [ref=e112]: · 100%
              - generic [ref=e113]:
                - generic [ref=e114]: standby
                - generic [ref=e115]: live
          - paragraph [ref=e116]: "Assumption A5: every incident sees all simulator drones."
        - generic [ref=e117]:
          - heading "Drone 1 (drone-1) live" [level=2] [ref=e118]:
            - generic [ref=e119]:
              - text: Drone 1
              - generic [ref=e120]: (drone-1)
            - generic [ref=e121]: live
          - paragraph [ref=e122]: Last update 3:38:55 AM (just now)
          - generic [ref=e123]:
            - generic [ref=e124]:
              - term [ref=e125]: Flight status
              - definition [ref=e126]: standby
            - generic [ref=e127]:
              - term [ref=e128]: Battery
              - definition [ref=e129]: 100 %
            - generic [ref=e130]:
              - term [ref=e131]: Height above take-off
              - definition [ref=e132]: 0.0 m
            - generic [ref=e133]:
              - term [ref=e134]: Altitude ASL
              - definition [ref=e135]: 560.0 m
            - generic [ref=e136]:
              - term [ref=e137]: Horizontal speed
              - definition [ref=e138]: 0.0 m/s
            - generic [ref=e139]:
              - term [ref=e140]: Vertical speed
              - definition [ref=e141]: 0.0 m/s
            - generic [ref=e142]:
              - term [ref=e143]: Latitude
              - definition [ref=e144]: "18.561300"
            - generic [ref=e145]:
              - term [ref=e146]: Longitude
              - definition [ref=e147]: "73.694400"
            - generic [ref=e148]:
              - term [ref=e149]: Heading
              - definition [ref=e150]: 47 °
          - group [ref=e151]:
            - generic "All fields from the simulator" [ref=e152] [cursor=pointer]
```

# Test source

```ts
  1   | import type { Page } from '@playwright/test';
  2   | import { test, expect, expectNoUnexpectedProblems } from '../../src/support/fixtures.js';
  3   | import { api } from '../../src/support/api.js';
  4   | import { metersBetween } from '../../src/support/geo.js';
  5   | import { thresholds } from '../../src/support/thresholds.js';
  6   | import { telemetryTopic } from '../../src/support/telemetry-tap.js';
  7   | 
  8   | /**
  9   |  * Level 2 · Telemetry: right drone, right values, right age.
  10  |  *
  11  |  * Truth for values is the simulator's state; truth for timing is the fault the test injected.
  12  |  * Out-of-order, missing and changed payloads are produced at the browser's network boundary
  13  |  * with a TelemetryTap (see telemetry-tap.ts), because no starter-kit fault reorders or
  14  |  * reshapes messages.
  15  |  */
  16  | 
  17  | /** Record every text a field shows from now on (catches values that flash up between polls). */
  18  | async function watchField(page: Page, testId: string): Promise<() => Promise<string[]>> {
  19  |   const key = `__watch_${testId.replace(/\W/g, '_')}`;
  20  |   await page.evaluate(
  21  |     ([sel, k]) => {
  22  |       const seen: string[] = [];
  23  |       (window as unknown as Record<string, string[]>)[k] = seen;
  24  |       const el = document.querySelector(`[data-testid="${sel}"]`);
  25  |       if (!el) throw new Error(`no ${sel}`);
  26  |       seen.push(el.textContent ?? '');
  27  |       new MutationObserver(() => seen.push(el.textContent ?? '')).observe(el, { subtree: true, childList: true, characterData: true });
  28  |     },
  29  |     [testId, key] as const,
  30  |   );
  31  |   return () => page.evaluate((k) => (window as unknown as Record<string, string[]>)[k], key);
  32  | }
  33  | 
  34  | test.describe('L2 · telemetry', () => {
  35  |   test('each drone’s panel shows that drone’s own values @B-08', async ({ crew }) => {
  36  |     const { people } = await crew('Telemetry association', ['Asha']);
  37  |     const { actor, view } = people[0];
  38  |     const truth = await api.simState();
  39  |     for (const [id, d] of Object.entries(truth.drones)) {
  40  |       await view.drones.select(id);
  41  |       await expect(actor.page.getByTestId('drone-detail-name')).toContainText(id);
  42  |       await expect(view.drones.field('latitude')).toHaveAttribute('data-freshness', 'live');
  43  |       const now = (await api.simState()).drones[id];
  44  |       const lat = await view.drones.number('latitude');
  45  |       const lon = await view.drones.number('longitude');
  46  |       expect(lat, `${id} latitude`).not.toBeNull();
  47  |       const off = metersBetween({ latitude: lat!, longitude: lon! }, now);
  48  |       // Shown with 6 decimals (≈0.1 m); drones are at their docks, so values are steady.
  49  |       expect(off, `${id} shows a position ${off.toFixed(2)} m from its own`).toBeLessThan(0.5);
  50  |       expect(await view.drones.number('battery'), `${id} battery`).toBe(Math.round(now.battery));
  51  |       await expect(view.drones.field('flight-status')).toHaveText(now.status);
  52  |       expect(d.id).toBe(id);
  53  |     }
  54  |     expectNoUnexpectedProblems(actor);
  55  |   });
  56  | 
  57  |   test('when updates stop arriving, drones go delayed then stale, values marked last known, then recover @B-09 @B-17', async ({ crew, faults }) => {
  58  |     const { people } = await crew('Telemetry stale', ['Asha']);
  59  |     const { actor, view } = people[0];
  60  |     await view.drones.select('drone-1');
  61  |     await expect.poll(() => view.drones.freshness().then((f) => Object.values(f))).toEqual(['live', 'live', 'live', 'live']);
  62  | 
  63  |     await faults.inject({ kind: 'socket-drop', value: 100 });
  64  |     const injectedAt = Date.now();
  65  | 
  66  |     await test.step(`every drone leaves "live" after ~${thresholds.liveMs / 1000} s`, async () => {
  67  |       await expect
  68  |         .poll(() => view.drones.freshness().then((f) => Object.values(f).every((s) => s !== 'live')), { timeout: thresholds.liveMs + thresholds.reactionMs })
> 69  |         .toBe(true);
      |          ^ Error: expect(received).toBe(expected) // Object.is equality
  70  |     });
  71  | 
  72  |     await test.step(`every drone is "stale" after ~${thresholds.staleMs / 1000} s, and values say "last known"`, async () => {
  73  |       await expect
  74  |         .poll(() => view.drones.freshness().then((f) => Object.values(f).every((s) => s === 'stale')), { timeout: thresholds.staleMs + thresholds.reactionMs - (Date.now() - injectedAt) })
  75  |         .toBe(true);
  76  |       await expect(view.drones.field('latitude')).toHaveAttribute('data-freshness', 'stale');
  77  |       await expect(view.drones.field('latitude')).toContainText('last known');
  78  |       await expect(actor.page.getByTestId('drone-detail-freshness')).toHaveText('stale');
  79  |     });
  80  | 
  81  |     await test.step('updates resume: every drone is live again', async () => {
  82  |       await faults.clear('socket-drop');
  83  |       await expect.poll(() => view.drones.freshness().then((f) => Object.values(f).every((s) => s === 'live')), { timeout: 10_000 }).toBe(true);
  84  |       await expect(view.drones.field('latitude')).not.toContainText('last known');
  85  |     });
  86  |     expectNoUnexpectedProblems(actor);
  87  |   });
  88  | 
  89  |   test('when the simulator goes offline, drones show disconnected with a warning, then recover @B-09', async ({ crew, faults }) => {
  90  |     const { people } = await crew('Telemetry offline', ['Asha']);
  91  |     const { actor, view } = people[0];
  92  |     await faults.inject({ kind: 'sim-offline', seconds: 30 });
  93  |     await expect(view.drones.linkWarning).toBeVisible({ timeout: 10_000 });
  94  |     await expect.poll(() => view.drones.freshness().then((f) => Object.values(f).every((s) => s === 'offline')), { timeout: 10_000 }).toBe(true);
  95  |     await expect(view.drones.rows.first().locator('.freshness')).toHaveText('disconnected');
  96  | 
  97  |     await faults.clear('sim-offline');
  98  |     await expect(view.drones.linkWarning).toHaveCount(0, { timeout: 15_000 });
  99  |     await expect.poll(() => view.drones.freshness().then((f) => Object.values(f).every((s) => s === 'live')), { timeout: 15_000 }).toBe(true);
  100 |     expectNoUnexpectedProblems(actor);
  101 |   });
  102 | 
  103 |   test('an older update arriving late never replaces a newer one @B-09', async ({ crew }) => {
  104 |     const { people } = await crew('Out of order', ['Asha'], { Asha: { tap: true } });
  105 |     const { actor, view } = people[0];
  106 |     const tap = actor.tap!;
  107 |     await tap.ready();
  108 |     await view.drones.select('drone-1');
  109 |     const topic = telemetryTopic('drone-1', 'global_position');
  110 |     type GP = { position: { latitude: number; longitude: number }; timestamp: number };
  111 |     await tap.nextFrame(topic);
  112 |     // Hold real position updates for drone-1, so only the frames below reach the page, in a
  113 |     // known order. (Without this, a real update can land between steps and make results
  114 |     // depend on timing.)
  115 |     const release = tap.hold(topic);
  116 |     const real = tap.latest(topic)!.payload as GP; // the newest the page has seen
  117 |     const at = (lat: number, ts: number): GP => ({ ...real, position: { ...real.position, latitude: lat }, timestamp: ts });
  118 |     const shown = (lat: number) => lat.toFixed(6);
  119 |     const seen = await watchField(actor.page, 'drone-field-latitude');
  120 | 
  121 |     await test.step('control: a NEWER update does reach the screen (so injection works)', async () => {
  122 |       const newer = real.position.latitude + 0.01; // ≈1.1 km north: unmistakable
  123 |       tap.inject(topic, at(newer, real.timestamp + 1));
  124 |       await expect(view.drones.field('latitude')).toContainText(shown(newer));
  125 |       tap.inject(topic, at(real.position.latitude, real.timestamp + 2));
  126 |       await expect(view.drones.field('latitude')).toContainText(shown(real.position.latitude));
  127 |     });
  128 | 
  129 |     await test.step('an OLDER update delivered late is ignored by the panel and the map', async () => {
  130 |       const before = (await seen()).length;
  131 |       const older = real.position.latitude + 0.02;
  132 |       tap.inject(topic, at(older, real.timestamp - 10_000));
  133 |       // A newer sentinel right after it: once the sentinel shows, the older frame has been handled.
  134 |       const sentinel = real.position.latitude + 0.000002; // 0.2 m: visible in 6 decimals
  135 |       tap.inject(topic, at(sentinel, real.timestamp + 3));
  136 |       await expect(view.drones.field('latitude')).toContainText(shown(sentinel));
  137 |       const texts = (await seen()).slice(before);
  138 |       expect(texts.filter((t) => t.includes(shown(older))), 'the late, older value was shown').toEqual([]);
  139 |       const drawn = (await view.map.drones()).find((d) => d.id === 'drone-1')!;
  140 |       const off = metersBetween(drawn, { latitude: sentinel, longitude: real.position.longitude });
  141 |       expect(off, 'map draws drone-1 at the newest position, m').toBeLessThan(thresholds.mapStationaryToleranceM);
  142 |     });
  143 |     release();
  144 |     expectNoUnexpectedProblems(actor);
  145 |   });
  146 | 
  147 |   test('missing, renamed and extra telemetry fields are shown honestly and break nothing @B-23', async ({ crew }) => {
  148 |     const { people } = await crew('Changed fields', ['Asha'], { Asha: { tap: true } });
  149 |     const { actor, view } = people[0];
  150 |     const tap = actor.tap!;
  151 |     await tap.ready();
  152 |     await view.drones.select('drone-1');
  153 |     const page = actor.page;
  154 | 
  155 |     await test.step('battery payload with "percent" renamed and a new field: battery shows unavailable, new fields are listed', async () => {
  156 |       const topic = telemetryTopic('drone-1', 'battery');
  157 |       const real = (await tap.nextFrame(topic)).payload as Record<string, unknown>;
  158 |       const release = tap.hold(topic); // keep real battery updates from overwriting the changed one
  159 |       const { percent, ...rest } = real;
  160 |       tap.inject(topic, { ...rest, charge_percent: percent, cell_count: 6 });
  161 |       await expect(view.drones.field('battery')).toHaveText('unavailable');
  162 |       await page.getByTestId('drone-all-fields').locator('summary').click();
  163 |       const group = page.locator('[data-testid="drone-all-fields"] [data-attribute="battery"]');
  164 |       await expect(group).toContainText('charge_percent');
  165 |       await expect(group).toContainText('cell_count');
  166 |       await expect(view.drones.rows.first()).not.toContainText(/NaN|undefined/);
  167 |       release();
  168 |       await expect(view.drones.field('battery')).toHaveText(/^\d+ %/, { timeout: 10_000 });
  169 |     });
```