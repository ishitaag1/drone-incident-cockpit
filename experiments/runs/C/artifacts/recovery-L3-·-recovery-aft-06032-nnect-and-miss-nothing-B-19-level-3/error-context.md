# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: level-3\recovery.spec.ts >> L3 · recovery >> after the server kicks every connection, both reconnect and miss nothing @B-19
- Location: tests\level-3\recovery.spec.ts:9:3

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
      - text: / E2E 1210222441-8-1 Kick ended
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
          - paragraph [ref=e16]: Ended at 3:55:06 AM by Asha. Read-only.
          - generic [ref=e17]:
            - term [ref=e18]: ID
            - definition [ref=e19]: inc-478
            - term [ref=e20]: Started
            - definition [ref=e21]: 3:54:43 AM by Asha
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
                - generic [ref=e33]: lead · joined 3:54:43 AM
              - generic [ref=e34]: online
            - listitem [ref=e35]:
              - generic [ref=e36]:
                - generic [ref=e37]: Ben
                - generic [ref=e38]: responder · joined 3:54:44 AM
              - generic [ref=e39]: online
        - generic [ref=e40]:
          - heading "Markers 1" [level=2] [ref=e41]:
            - generic [ref=e42]: Markers
            - generic [ref=e43]: "1"
          - list [ref=e44]:
            - listitem "Show on map" [ref=e45] [cursor=pointer]:
              - generic [ref=e46]:
                - generic [ref=e47]: After the drop
                - generic [ref=e48]: You · 3:54:54 AM · 18.56130, 73.69440
        - generic [ref=e49]:
          - heading "Chat 2" [level=2] [ref=e50]:
            - generic [ref=e51]: Chat
            - generic [ref=e52]: "2"
          - list [ref=e53]:
            - listitem [ref=e54]:
              - generic [ref=e55]:
                - generic [ref=e56]: You
                - generic [ref=e57]: 3:54:52 AM
                - generic "Stored by the server in the incident log. Read receipts are not supported." [ref=e58]: sent
              - generic [ref=e59]: Before the drop
            - listitem [ref=e60]:
              - generic [ref=e61]:
                - generic [ref=e62]: You
                - generic [ref=e63]: 3:54:52 AM
                - generic "Stored by the server in the incident log. Read receipts are not supported." [ref=e64]: sent
              - generic [ref=e65]: Right after the drop
          - paragraph [ref=e66]: The incident has ended. Chat is read-only.
        - generic [ref=e67]:
          - heading "History 7" [level=2] [ref=e68]:
            - generic [ref=e69]: History
            - generic [ref=e70]: "7"
          - list [ref=e71]:
            - listitem [ref=e72]:
              - generic "2026-12-10T22:24:43.194Z · event inc-478#1" [ref=e73]: 3:54:43 AM
              - generic [ref=e74]: Asha started “E2E 1210222441-8-1 Kick”
            - listitem [ref=e75]:
              - generic "2026-12-10T22:24:43.194Z · event inc-478#2" [ref=e76]: 3:54:43 AM
              - generic [ref=e77]: Asha joined as lead
            - listitem [ref=e78]:
              - generic "2026-12-10T22:24:44.133Z · event inc-478#3" [ref=e79]: 3:54:44 AM
              - generic [ref=e80]: Ben joined as responder
            - listitem [ref=e81]:
              - generic "2026-12-10T22:24:52.252Z · event inc-478#4" [ref=e82]: 3:54:52 AM
              - generic [ref=e83]: "Asha → everyone: Before the drop"
            - listitem [ref=e84]:
              - generic "2026-12-10T22:24:52.693Z · event inc-478#5" [ref=e85]: 3:54:52 AM
              - generic [ref=e86]: "Asha → everyone: Right after the drop"
            - listitem [ref=e87]:
              - generic "2026-12-10T22:24:54.979Z · event inc-478#6" [ref=e88]: 3:54:54 AM
              - generic [ref=e89]: Asha marked “After the drop” at 18.56130, 73.69440
            - listitem [ref=e90]:
              - generic "2026-12-10T22:25:06.065Z · event inc-478#7" [ref=e91]: 3:55:06 AM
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
          - paragraph [ref=e153]: Last update 3:55:08 AM (just now)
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
  1   | ﻿import { test, expect, expectNoUnexpectedProblems } from '../../src/support/fixtures.js';
  2   | import { thresholds } from '../../src/support/thresholds.js';
  3   | 
  4   | /**
  5   |  * Level 3 · Network disconnect, reconnect and recovery. Nothing sent while someone is
  6   |  * disconnected may be lost or duplicated, and the screen must say when it is not live.
  7   |  */
  8   | test.describe('L3 · recovery', () => {
  9   |   test('after the server kicks every connection, both reconnect and miss nothing @B-19', async ({ crew, faults }) => {
  10  |     const { get } = await crew('Kick', ['Asha', 'Ben']);
  11  |     const asha = get('Asha');
  12  |     const ben = get('Ben');
  13  |     await asha.view.chat.send('Before the drop');
  14  |     await expect(ben.view.chat.byText('Before the drop')).toHaveCount(1);
  15  | 
  16  |     await faults.inject({ kind: 'socket-kick' });
  17  |     await asha.view.chat.send('Right after the drop');
  18  |     await asha.view.markers.place('After the drop');
  19  | 
  20  |     for (const p of [asha, ben]) {
  21  |       await expect(p.view.updates).toHaveText('updates live', { timeout: 15_000 });
  22  |       await expect(p.view.chat.byText('Before the drop')).toHaveCount(1);
  23  |       await expect(p.view.chat.byText('Right after the drop')).toHaveCount(1, { timeout: thresholds.propagationMs + 5_000 });
> 24  |       await expect(p.view.markers.rows).toHaveCount(1);
      |                                         ^ Error: expect(locator).toHaveCount(expected) failed
  25  |     }
  26  |     expect((await ben.view.chat.list()).map((m) => m.text)).toEqual(['Before the drop', 'Right after the drop']);
  27  |     for (const p of [asha, ben]) p.actor.expectRequestFailure(/socket\.io/);
  28  |     expectNoUnexpectedProblems(asha.actor, ben.actor);
  29  |   });
  30  | 
  31  |   test('a person who loses their network catches up on everything when it returns, exactly once @B-19 @B-15', async ({ crew }) => {
  32  |     const { get } = await crew('Offline', ['Asha', 'Ben'], { Ben: { tap: true, ownBrowser: true } });
  33  |     const asha = get('Asha');
  34  |     const ben = get('Ben');
  35  | 
  36  |     // Let the page finish loading first (map code included): this test is about catching up on
  37  |     // data. Losing the network *during* loading is a separate test below.
  38  |     await ben.view.map.ready();
  39  | 
  40  |     await test.step('Ben goes offline; his screen stops claiming live updates', async () => {
  41  |       ben.actor.log('loses network');
  42  |       await ben.actor.context.setOffline(true);
  43  |       ben.actor.tap!.cut();
  44  |       await expect(ben.view.updates).not.toHaveText('updates live', { timeout: 30_000 });
  45  |     });
  46  | 
  47  |     await test.step('meanwhile Asha posts two messages and a marker', async () => {
  48  |       await asha.view.chat.send('Missed message one');
  49  |       await asha.view.chat.send('Missed message two');
  50  |       await asha.view.markers.place('Missed marker');
  51  |       await expect(asha.view.markers.rows).toHaveCount(1);
  52  |     });
  53  | 
  54  |     await test.step('Ben tries to send while offline: it is not shown as sent', async () => {
  55  |       await ben.view.chat.send('Sent while offline');
  56  |       await expect(ben.view.chat.pending).toHaveCount(1);
  57  |       await expect(ben.view.chat.byText('Sent while offline')).toHaveCount(0);
  58  |     });
  59  | 
  60  |     await test.step('network returns: Ben has everything once, in order, and his message goes out once', async () => {
  61  |       ben.actor.log('network returns');
  62  |       ben.actor.tap!.restore();
  63  |       await ben.actor.context.setOffline(false);
  64  |       await expect(ben.view.updates).toHaveText('updates live', { timeout: 30_000 });
  65  |       await expect(ben.view.chat.byText('Sent while offline')).toHaveCount(1, { timeout: 30_000 });
  66  |       await expect(ben.view.chat.pending).toHaveCount(0);
  67  |       await expect(ben.view.markers.rows).toHaveCount(1);
  68  |       const texts = (await ben.view.chat.list()).map((m) => m.text);
  69  |       expect(texts.filter((t) => t.startsWith('Missed message'))).toEqual(['Missed message one', 'Missed message two']);
  70  |       expect(new Set(texts).size, 'no duplicates').toBe(texts.length);
  71  |       await expect(asha.view.chat.byText('Sent while offline')).toHaveCount(1, { timeout: thresholds.propagationMs });
  72  |     });
  73  | 
  74  |     // Requests failing while the network is off are the point of this test.
  75  |     ben.actor.expectRequestFailure(/localhost:40(00|10)|socket\.io|ERR_INTERNET_DISCONNECTED/);
  76  |     expectNoUnexpectedProblems(asha.actor, ben.actor);
  77  |   });
  78  | 
  79  |   test('if the map cannot load, the rest of the incident page still works @B-19 @B-07', async ({ crew, cast }) => {
  80  |     // User goal: a responder on a bad connection still sees people, chat and drones even if the
  81  |     // map's code fails to download. Reproduced deterministically by failing that one download.
  82  |     const { incidentId, get } = await crew('Map load failure', ['Asha']);
  83  |     const ben = await cast.open('Ben');
  84  |     ben.expectRequestFailure(/CesiumMap|cesium/i);
  85  |     await ben.page.route(/\/(CesiumMap|cesium)[^/]*\.(tsx|js)(\?|$)/i, (r) => r.abort('internetdisconnected'));
  86  |     const { IncidentPage } = await import('../../src/pages/incident.js');
  87  |     const view = new IncidentPage(ben, incidentId);
  88  |     await view.open();
  89  |     await view.join('Ben');
  90  | 
  91  |     await expect(view.title, 'incident header still shown').toBeVisible();
  92  |     await expect(ben.page.getByTestId('participant-list')).toBeVisible();
  93  |     await expect(ben.page.getByTestId('chat-panel')).toBeVisible();
  94  |     await expect(ben.page.getByTestId('incident-drone-list')).toBeVisible();
  95  |     await expect(ben.page.getByTestId('map-load-error'), 'the map area says it could not load').toBeVisible();
  96  |     await view.chat.send('Map is down for me');
  97  |     await expect(get('Asha').view.chat.byText('Map is down for me')).toHaveCount(1);
  98  | 
  99  |     await test.step('the network recovers and "Try again" brings the map back', async () => {
  100 |       await ben.page.unroute(/\/(CesiumMap|cesium)[^/]*\.(tsx|js)(\?|$)/i);
  101 |       await ben.page.getByTestId('map-load-retry').click();
  102 |       await expect(ben.page.getByTestId('map-load-error')).toHaveCount(0);
  103 |       await view.map.ready();
  104 |       await expect.poll(async () => (await view.map.drones()).length).toBeGreaterThan(0);
  105 |     });
  106 |   });
  107 | });
  108 | 
```