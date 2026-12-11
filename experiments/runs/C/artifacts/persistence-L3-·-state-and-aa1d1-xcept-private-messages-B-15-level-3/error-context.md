# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: level-3\persistence.spec.ts >> L3 · state and persistence >> someone joining late sees what happened before they arrived, except private messages @B-15
- Location: tests\level-3\persistence.spec.ts:46:3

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
      - text: / E2E 1210222410-7-1 Late join ended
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
          - paragraph [ref=e16]: Ended at 3:54:34 AM by Asha. Read-only.
          - generic [ref=e17]:
            - term [ref=e18]: ID
            - definition [ref=e19]: inc-477
            - term [ref=e20]: Started
            - definition [ref=e21]: 3:54:11 AM by Asha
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
                - generic [ref=e33]: lead · joined 3:54:11 AM
              - generic [ref=e34]: online
            - listitem [ref=e35]:
              - generic [ref=e36]:
                - generic [ref=e37]: Ben
                - generic [ref=e38]: responder · joined 3:54:13 AM
              - generic [ref=e39]: online
        - generic [ref=e40]:
          - heading "Markers 1" [level=2] [ref=e41]:
            - generic [ref=e42]: Markers
            - generic [ref=e43]: "1"
          - list [ref=e44]:
            - listitem "Show on map" [ref=e45] [cursor=pointer]:
              - generic [ref=e46]:
                - generic [ref=e47]: Pump 3
                - generic [ref=e48]: You · 3:54:23 AM · 18.56130, 73.69440
        - generic [ref=e49]:
          - heading "Chat 2" [level=2] [ref=e50]:
            - generic [ref=e51]: Chat
            - generic [ref=e52]: "2"
          - list [ref=e53]:
            - listitem [ref=e54]:
              - generic [ref=e55]:
                - generic [ref=e56]: You
                - generic [ref=e57]: 3:54:21 AM
                - generic "Stored by the server in the incident log. Read receipts are not supported." [ref=e58]: sent
              - generic [ref=e59]: Gas main shut off
            - listitem [ref=e60]:
              - generic [ref=e61]:
                - generic [ref=e62]: Ben
                - generic [ref=e63]: to you
                - generic [ref=e64]: 3:54:21 AM
              - generic [ref=e65]: "Only for Asha: smell near pump 3"
          - paragraph [ref=e66]: The incident has ended. Chat is read-only.
        - generic [ref=e67]:
          - heading "History 7" [level=2] [ref=e68]:
            - generic [ref=e69]: History
            - generic [ref=e70]: "7"
          - list [ref=e71]:
            - listitem [ref=e72]:
              - generic "2026-12-10T22:24:11.972Z · event inc-477#1" [ref=e73]: 3:54:11 AM
              - generic [ref=e74]: Asha started “E2E 1210222410-7-1 Late join”
            - listitem [ref=e75]:
              - generic "2026-12-10T22:24:11.972Z · event inc-477#2" [ref=e76]: 3:54:11 AM
              - generic [ref=e77]: Asha joined as lead
            - listitem [ref=e78]:
              - generic "2026-12-10T22:24:13.004Z · event inc-477#3" [ref=e79]: 3:54:13 AM
              - generic [ref=e80]: Ben joined as responder
            - listitem [ref=e81]:
              - generic "2026-12-10T22:24:21.265Z · event inc-477#4" [ref=e82]: 3:54:21 AM
              - generic [ref=e83]: "Asha → everyone: Gas main shut off"
            - listitem [ref=e84]:
              - generic "2026-12-10T22:24:21.862Z · event inc-477#5" [ref=e85]: 3:54:21 AM
              - generic [ref=e86]: "Ben → Asha (direct): Only for Asha: smell near pump 3"
            - listitem [ref=e87]:
              - generic "2026-12-10T22:24:23.245Z · event inc-477#6" [ref=e88]: 3:54:23 AM
              - generic [ref=e89]: Asha marked “Pump 3” at 18.56130, 73.69440
            - listitem [ref=e90]:
              - generic "2026-12-10T22:24:34.170Z · event inc-477#7" [ref=e91]: 3:54:34 AM
              - generic [ref=e92]: Asha ended the incident
          - paragraph [ref=e93]: "Recorded: incident start and end, joins and leaves, markers, messages and drone alerts, in server order. Not recorded: telemetry, video, or brief disconnects. Direct messages you were not part of are not shown."
      - generic [ref=e95]:
        - group "Map view" [ref=e101]:
          - button "2D" [ref=e102] [cursor=pointer]
          - button "3D" [pressed] [ref=e103] [cursor=pointer]
        - generic [ref=e105]:
          - generic [ref=e106]: FPV · Drone 1
          - generic [ref=e107]: live
      - generic [ref=e109]:
        - generic [ref=e110]:
          - heading "Drones 4" [level=2] [ref=e111]:
            - generic [ref=e112]: Drones
            - generic [ref=e113]: "4"
          - list [ref=e114]:
            - listitem [ref=e115] [cursor=pointer]:
              - generic [ref=e116]:
                - generic [ref=e117]: Drone 1
                - generic [ref=e118]:
                  - text: updated just now
                  - generic [ref=e119]: · 100%
              - generic [ref=e120]:
                - generic [ref=e121]: standby
                - generic [ref=e122]: live
            - listitem [ref=e123] [cursor=pointer]:
              - generic [ref=e124]:
                - generic [ref=e125]: Drone 2
                - generic [ref=e126]:
                  - text: updated just now
                  - generic [ref=e127]: · 100%
              - generic [ref=e128]:
                - generic [ref=e129]: standby
                - generic [ref=e130]: live
            - listitem [ref=e131] [cursor=pointer]:
              - generic [ref=e132]:
                - generic [ref=e133]: Drone 3
                - generic [ref=e134]:
                  - text: updated just now
                  - generic [ref=e135]: · 100%
              - generic [ref=e136]:
                - generic [ref=e137]: standby
                - generic [ref=e138]: live
            - listitem [ref=e139] [cursor=pointer]:
              - generic [ref=e140]:
                - generic [ref=e141]: Drone 4
                - generic [ref=e142]:
                  - text: updated just now
                  - generic [ref=e143]: · 100%
              - generic [ref=e144]:
                - generic [ref=e145]: standby
                - generic [ref=e146]: live
          - paragraph [ref=e147]: "Assumption A5: every incident sees all simulator drones."
        - generic [ref=e148]:
          - heading "Drone 1 (drone-1) live" [level=2] [ref=e149]:
            - generic [ref=e150]:
              - text: Drone 1
              - generic [ref=e151]: (drone-1)
            - generic [ref=e152]: live
          - paragraph [ref=e153]: Last update 3:54:36 AM (just now)
          - generic [ref=e154]:
            - generic [ref=e155]:
              - term [ref=e156]: Flight status
              - definition [ref=e157]: standby
            - generic [ref=e158]:
              - term [ref=e159]: Battery
              - definition [ref=e160]: 100 %
            - generic [ref=e161]:
              - term [ref=e162]: Height above take-off
              - definition [ref=e163]: 0.0 m
            - generic [ref=e164]:
              - term [ref=e165]: Altitude ASL
              - definition [ref=e166]: 560.0 m
            - generic [ref=e167]:
              - term [ref=e168]: Horizontal speed
              - definition [ref=e169]: 0.0 m/s
            - generic [ref=e170]:
              - term [ref=e171]: Vertical speed
              - definition [ref=e172]: 0.0 m/s
            - generic [ref=e173]:
              - term [ref=e174]: Latitude
              - definition [ref=e175]: "18.561300"
            - generic [ref=e176]:
              - term [ref=e177]: Longitude
              - definition [ref=e178]: "73.694400"
            - generic [ref=e179]:
              - term [ref=e180]: Heading
              - definition [ref=e181]: 47 °
          - group [ref=e182]:
            - generic "All fields from the simulator" [ref=e183] [cursor=pointer]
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
  24  |     await expect(ben.view.markers.rows).toHaveCount(1);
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
> 53  |     await expect(ben.view.markers.rows).toHaveCount(1);
      |                                         ^ Error: expect(locator).toHaveCount(expected) failed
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