# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: level-3\persistence.spec.ts >> L3 · state and persistence >> refreshing, or leaving the page and coming back, keeps identity, chat, markers and history @B-14 @B-15
- Location: tests\level-3\persistence.spec.ts:18:3

# Error details

```
Error: expect(locator).toHaveCount(expected) failed

Locator:  locator('[data-testid^="marker-row-"]')
Expected: 1
Received: 0
Timeout:  10000ms

Call log:
  - Expect "toHaveCount" locator('[data-testid^="marker-row-"]') with timeout 10000ms
  - waiting for locator('[data-testid^="marker-row-"]')
    23 × locator resolved to 0 elements
       - unexpected value "0"

```

# Page snapshot

```yaml
- generic [ref=e3]:
  - banner [ref=e4]:
    - generic [ref=e5]:
      - link "Incidents" [ref=e6] [cursor=pointer]:
        - /url: /incidents?lat=18.5613&lon=73.6944
      - text: / E2E 1210222205-6-1 Refresh ended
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
          - paragraph [ref=e16]: Ended at 3:54:02 AM by Asha. Read-only.
          - generic [ref=e17]:
            - term [ref=e18]: ID
            - definition [ref=e19]: inc-476
            - term [ref=e20]: Started
            - definition [ref=e21]: 3:53:43 AM by Asha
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
                - generic [ref=e33]: lead · joined 3:53:43 AM
              - generic [ref=e34]: online
            - listitem [ref=e35]:
              - generic [ref=e36]:
                - generic [ref=e37]: Ben
                - generic [ref=e38]: responder · joined 3:53:44 AM
              - generic [ref=e39]: online
        - generic [ref=e40]:
          - heading "Markers 1" [level=2] [ref=e41]:
            - generic [ref=e42]: Markers
            - generic [ref=e43]: "1"
          - list [ref=e44]:
            - listitem "Show on map" [ref=e45] [cursor=pointer]:
              - generic [ref=e46]:
                - generic [ref=e47]: Cordon
                - generic [ref=e48]: You · 3:53:51 AM · 18.56130, 73.69440
        - generic [ref=e49]:
          - heading "Chat 1" [level=2] [ref=e50]:
            - generic [ref=e51]: Chat
            - generic [ref=e52]: "1"
          - list [ref=e53]:
            - listitem [ref=e54]:
              - generic [ref=e55]:
                - generic [ref=e56]: You
                - generic [ref=e57]: 3:53:49 AM
                - generic "Stored by the server in the incident log. Read receipts are not supported." [ref=e58]: sent
              - generic [ref=e59]: Perimeter set at 200 m
          - paragraph [ref=e60]: The incident has ended. Chat is read-only.
        - generic [ref=e61]:
          - heading "History 6" [level=2] [ref=e62]:
            - generic [ref=e63]: History
            - generic [ref=e64]: "6"
          - list [ref=e65]:
            - listitem [ref=e66]:
              - generic "2026-12-10T22:23:43.286Z · event inc-476#1" [ref=e67]: 3:53:43 AM
              - generic [ref=e68]: Asha started “E2E 1210222205-6-1 Refresh”
            - listitem [ref=e69]:
              - generic "2026-12-10T22:23:43.286Z · event inc-476#2" [ref=e70]: 3:53:43 AM
              - generic [ref=e71]: Asha joined as lead
            - listitem [ref=e72]:
              - generic "2026-12-10T22:23:44.186Z · event inc-476#3" [ref=e73]: 3:53:44 AM
              - generic [ref=e74]: Ben joined as responder
            - listitem [ref=e75]:
              - generic "2026-12-10T22:23:49.791Z · event inc-476#4" [ref=e76]: 3:53:49 AM
              - generic [ref=e77]: "Asha → everyone: Perimeter set at 200 m"
            - listitem [ref=e78]:
              - generic "2026-12-10T22:23:51.844Z · event inc-476#5" [ref=e79]: 3:53:51 AM
              - generic [ref=e80]: Asha marked “Cordon” at 18.56130, 73.69440
            - listitem [ref=e81]:
              - generic "2026-12-10T22:24:02.669Z · event inc-476#6" [ref=e82]: 3:54:02 AM
              - generic [ref=e83]: Asha ended the incident
          - paragraph [ref=e84]: "Recorded: incident start and end, joins and leaves, markers, messages and drone alerts, in server order. Not recorded: telemetry, video, or brief disconnects. Direct messages you were not part of are not shown."
      - generic [ref=e86]:
        - group "Map view" [ref=e92]:
          - button "2D" [ref=e93] [cursor=pointer]
          - button "3D" [pressed] [ref=e94] [cursor=pointer]
        - generic [ref=e96]:
          - generic [ref=e97]: FPV · Drone 1
          - generic [ref=e98]: live
      - generic [ref=e100]:
        - generic [ref=e101]:
          - heading "Drones 4" [level=2] [ref=e102]:
            - generic [ref=e103]: Drones
            - generic [ref=e104]: "4"
          - list [ref=e105]:
            - listitem [ref=e106] [cursor=pointer]:
              - generic [ref=e107]:
                - generic [ref=e108]: Drone 1
                - generic [ref=e109]:
                  - text: updated just now
                  - generic [ref=e110]: · 100%
              - generic [ref=e111]:
                - generic [ref=e112]: standby
                - generic [ref=e113]: live
            - listitem [ref=e114] [cursor=pointer]:
              - generic [ref=e115]:
                - generic [ref=e116]: Drone 2
                - generic [ref=e117]:
                  - text: updated just now
                  - generic [ref=e118]: · 100%
              - generic [ref=e119]:
                - generic [ref=e120]: standby
                - generic [ref=e121]: live
            - listitem [ref=e122] [cursor=pointer]:
              - generic [ref=e123]:
                - generic [ref=e124]: Drone 3
                - generic [ref=e125]:
                  - text: updated just now
                  - generic [ref=e126]: · 100%
              - generic [ref=e127]:
                - generic [ref=e128]: standby
                - generic [ref=e129]: live
            - listitem [ref=e130] [cursor=pointer]:
              - generic [ref=e131]:
                - generic [ref=e132]: Drone 4
                - generic [ref=e133]:
                  - text: updated just now
                  - generic [ref=e134]: · 100%
              - generic [ref=e135]:
                - generic [ref=e136]: standby
                - generic [ref=e137]: live
          - paragraph [ref=e138]: "Assumption A5: every incident sees all simulator drones."
        - generic [ref=e139]:
          - heading "Drone 1 (drone-1) live" [level=2] [ref=e140]:
            - generic [ref=e141]:
              - text: Drone 1
              - generic [ref=e142]: (drone-1)
            - generic [ref=e143]: live
          - paragraph [ref=e144]: Last update 3:54:05 AM (just now)
          - generic [ref=e145]:
            - generic [ref=e146]:
              - term [ref=e147]: Flight status
              - definition [ref=e148]: standby
            - generic [ref=e149]:
              - term [ref=e150]: Battery
              - definition [ref=e151]: 100 %
            - generic [ref=e152]:
              - term [ref=e153]: Height above take-off
              - definition [ref=e154]: 0.0 m
            - generic [ref=e155]:
              - term [ref=e156]: Altitude ASL
              - definition [ref=e157]: 560.0 m
            - generic [ref=e158]:
              - term [ref=e159]: Horizontal speed
              - definition [ref=e160]: 0.0 m/s
            - generic [ref=e161]:
              - term [ref=e162]: Vertical speed
              - definition [ref=e163]: 0.0 m/s
            - generic [ref=e164]:
              - term [ref=e165]: Latitude
              - definition [ref=e166]: "18.561300"
            - generic [ref=e167]:
              - term [ref=e168]: Longitude
              - definition [ref=e169]: "73.694400"
            - generic [ref=e170]:
              - term [ref=e171]: Heading
              - definition [ref=e172]: 47 °
          - group [ref=e173]:
            - generic "All fields from the simulator" [ref=e174] [cursor=pointer]
```

# Test source

```ts
  1   | import { execFileSync } from 'node:child_process';
  2   | import { resolve } from 'node:path';
  3   | import { test, expect, expectNoUnexpectedProblems } from '../../src/support/fixtures.js';
  4   | import { api } from '../../src/support/api.js';
  5   | import { IncidentPage } from '../../src/pages/incident.js';
  6   | 
  7   | /**
  8   |  * Level 3 · State and persistence: refresh, leaving the page and coming back, joining late,
  9   |  * and (opt-in) a backend restart.
  10  |  */
  11  | const snapshotOf = async (v: IncidentPage) => ({
  12  |   chat: (await v.chat.list()).map((m) => [m.id, m.authorId, m.text]),
  13  |   markers: (await v.markers.list()).map((m) => [m.id, m.authorId, m.latitude, m.longitude]),
  14  |   history: (await v.history.list()).map((e) => [e.seq, e.type, e.actorId]),
  15  | });
  16  | 
  17  | test.describe('L3 · state and persistence', () => {
  18  |   test('refreshing, or leaving the page and coming back, keeps identity, chat, markers and history @B-14 @B-15', async ({ crew }) => {
  19  |     const { get } = await crew('Refresh', ['Asha', 'Ben']);
  20  |     const asha = get('Asha');
  21  |     const ben = get('Ben');
  22  |     await asha.view.chat.send('Perimeter set at 200 m');
  23  |     await asha.view.markers.place('Cordon');
> 24  |     await expect(ben.view.markers.rows).toHaveCount(1);
      |                                         ^ Error: expect(locator).toHaveCount(expected) failed
  25  |     await expect(ben.view.chat.messages).toHaveCount(1);
  26  |     const before = await snapshotOf(ben.view);
  27  | 
  28  |     await test.step('Ben refreshes', async () => {
  29  |       await ben.view.reload();
  30  |       await ben.view.expectInWorkspace();
  31  |       await expect(ben.view.me).toHaveText('Ben (responder)');
  32  |       await expect.poll(() => snapshotOf(ben.view)).toEqual(before);
  33  |     });
  34  | 
  35  |     await test.step('Ben opens the cockpit, then comes back to the incident in the same tab', async () => {
  36  |       await ben.actor.page.goto('/', { waitUntil: 'domcontentloaded' });
  37  |       await ben.view.open();
  38  |       await ben.view.expectInWorkspace();
  39  |       await expect(ben.view.me).toHaveText('Ben (responder)');
  40  |       await expect.poll(() => snapshotOf(ben.view)).toEqual(before);
  41  |       await expect(asha.view.presentCount).toHaveText('2 present');
  42  |     });
  43  |     expectNoUnexpectedProblems(asha.actor, ben.actor);
  44  |   });
  45  | 
  46  |   test('someone joining late sees what happened before they arrived, except private messages @B-15', async ({ crew, cast }) => {
  47  |     const { incidentId, get } = await crew('Late join', ['Asha', 'Ben']);
  48  |     const asha = get('Asha');
  49  |     const ben = get('Ben');
  50  |     await asha.view.chat.send('Gas main shut off');
  51  |     await ben.view.chat.send('Only for Asha: smell near pump 3', ['Asha']);
  52  |     await asha.view.markers.place('Pump 3');
  53  |     await expect(ben.view.markers.rows).toHaveCount(1);
  54  | 
  55  |     const cara = await cast.open('Cara');
  56  |     const caraView = new IncidentPage(cara, incidentId);
  57  |     await caraView.open();
  58  |     await caraView.join('Cara');
  59  | 
  60  |     await expect(caraView.chat.byText('Gas main shut off')).toHaveCount(1);
  61  |     await expect(caraView.chat.messages).toHaveCount(1);
  62  |     await expect(cara.page.getByText('smell near pump 3')).toHaveCount(0);
  63  |     expect((await caraView.markers.list()).map((m) => m.id)).toEqual((await asha.view.markers.list()).map((m) => m.id));
  64  |     // Cara's history: every entry Asha sees except Ben's private message to Asha, which the
  65  |     // product leaves out for non-recipients. The server keeps the slot as a hidden placeholder,
  66  |     // so Cara's record has no sequence gap but carries none of its content.
  67  |     const ashaToken = (await asha.actor.tokenFor(incidentId))!.token;
  68  |     const caraToken = (await cara.tokenFor(incidentId))!.token;
  69  |     await expect.poll(async () => (await asha.view.history.list()).length).toBe((await api.events(incidentId, ashaToken)).length);
  70  |     const ashaHistory = await asha.view.history.list();
  71  |     const dmSeq = ashaHistory.filter((e) => e.type === 'message.posted')[1].seq; // Ben's private message
  72  |     await expect.poll(async () => (await caraView.history.list()).map((e) => e.seq)).toEqual(ashaHistory.filter((e) => e.seq !== dmSeq).map((e) => e.seq));
  73  |     const caraHistory = await caraView.history.list();
  74  |     const caraRecord = await api.events(incidentId, caraToken);
  75  |     expect(caraRecord.map((e) => e.seq), 'server record for Cara has no gap').toEqual(caraRecord.map((_, i) => i + 1));
  76  |     expect(caraRecord.find((e) => e.seq === dmSeq)?.type, 'the private message is a placeholder for Cara').toBe('redacted');
  77  |     expect(JSON.stringify(caraRecord)).not.toContain('pump 3');
  78  |     expect(JSON.stringify(caraHistory)).not.toContain('pump 3');
  79  |     expectNoUnexpectedProblems(asha.actor, ben.actor, cara);
  80  |   });
  81  | 
  82  |   test('history survives a backend restart (opt-in: E2E_ALLOW_RESTART=1) @B-14 @B-21', async ({ crew }) => {
  83  |     test.skip(process.env.E2E_ALLOW_RESTART !== '1', 'Restarts the backend container; run with E2E_ALLOW_RESTART=1');
  84  |     test.setTimeout(180_000);
  85  |     const { incidentId, get } = await crew('Restart', ['Asha']);
  86  |     const asha = get('Asha');
  87  |     await asha.view.chat.send('Before the restart');
  88  |     await asha.view.markers.place('Kept');
  89  |     const token = (await asha.actor.tokenFor(incidentId))!.token;
  90  |     const before = await api.events(incidentId, token);
  91  | 
  92  |     asha.actor.log('restarts the backend container');
  93  |     execFileSync('docker', ['compose', 'restart', 'backend'], { cwd: resolve(process.cwd(), '..'), stdio: 'pipe', timeout: 120_000 });
  94  |     await expect.poll(async () => (await api.health().catch(() => null))?.status, { timeout: 60_000 }).toBe('ok');
  95  | 
  96  |     expect((await api.events(incidentId, token)).map((e) => [e.seq, e.type, e.actorId, e.at])).toEqual(before.map((e) => [e.seq, e.type, e.actorId, e.at]));
  97  |     await asha.view.reload();
  98  |     await asha.view.expectInWorkspace();
  99  |     await expect(asha.view.chat.byText('Before the restart')).toHaveCount(1);
  100 |     await expect(asha.view.markers.rows).toHaveCount(1);
  101 |     // The backend going away mid-test produces failed requests; those are the point of this test.
  102 |     asha.actor.expectRequestFailure(/localhost:4000/);
  103 |     expectNoUnexpectedProblems(asha.actor);
  104 |   });
  105 | });
  106 | 
```