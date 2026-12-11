# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: level-3\collaboration.spec.ts >> chat, private messages and markers reach exactly the right people, once, in one order @B-11 @B-12 @B-13
- Location: tests\level-3\collaboration.spec.ts:10:1

# Error details

```
Error: expect(locator).toHaveCount(expected) failed

Locator:  locator('[data-testid^="marker-row-"]')
Expected: 1
Received: 0
Timeout:  3000ms

Call log:
  - Expect "toHaveCount" locator('[data-testid^="marker-row-"]') with timeout 3000ms
  - waiting for locator('[data-testid^="marker-row-"]')
    8 × locator resolved to 0 elements
      - unexpected value "0"

```

# Page snapshot

```yaml
- generic [ref=e3]:
  - banner [ref=e4]:
    - generic [ref=e5]:
      - link "Incidents" [ref=e6] [cursor=pointer]:
        - /url: /incidents?lat=18.5613&lon=73.6944
      - text: / E2E 1210222026-5-1 Collab A ended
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
          - paragraph [ref=e16]: Ended at 3:51:30 AM by Asha. Read-only.
          - generic [ref=e17]:
            - term [ref=e18]: ID
            - definition [ref=e19]: inc-471
            - term [ref=e20]: Started
            - definition [ref=e21]: 3:50:28 AM by Asha
            - term [ref=e22]: You
            - definition [ref=e23]: Asha (lead)
          - paragraph [ref=e24]: "Simplification: any participant may end the incident (no roles yet)."
        - generic [ref=e25]:
          - heading "Participants 3 present" [level=2] [ref=e26]:
            - generic [ref=e27]: Participants
            - generic [ref=e28]: 3 present
          - list [ref=e29]:
            - listitem [ref=e30]:
              - generic [ref=e31]:
                - generic [ref=e32]: Asha (you)
                - generic [ref=e33]: lead · joined 3:50:28 AM
              - generic [ref=e34]: online
            - listitem [ref=e35]:
              - generic [ref=e36]:
                - generic [ref=e37]: Ben
                - generic [ref=e38]: responder · joined 3:50:29 AM
              - generic [ref=e39]: online
            - listitem [ref=e40]:
              - generic [ref=e41]:
                - generic [ref=e42]: Cara
                - generic [ref=e43]: responder · joined 3:50:30 AM
              - generic [ref=e44]: online
        - generic [ref=e45]:
          - heading "Markers 0" [level=2] [ref=e46]:
            - generic [ref=e47]: Markers
            - generic [ref=e48]: "0"
          - list [ref=e49]:
            - listitem [ref=e50]: No markers yet.
        - generic [ref=e51]:
          - heading "Chat 3" [level=2] [ref=e52]:
            - generic [ref=e53]: Chat
            - generic [ref=e54]: "3"
          - list [ref=e55]:
            - listitem [ref=e56]:
              - generic [ref=e57]:
                - generic [ref=e58]: You
                - generic [ref=e59]: 3:51:11 AM
                - generic "Stored by the server in the incident log. Read receipts are not supported." [ref=e60]: sent
              - generic [ref=e61]: Evacuate block C
            - listitem [ref=e62]:
              - generic [ref=e63]:
                - generic [ref=e64]: Ben
                - generic [ref=e65]: to you
                - generic [ref=e66]: 3:51:14 AM
              - generic [ref=e67]: Asha, I have the keys to the store room
            - listitem [ref=e68]:
              - generic [ref=e69]:
                - generic [ref=e70]: Cara
                - generic [ref=e71]: 3:51:18 AM
              - generic [ref=e72]: Assembly point marked
          - paragraph [ref=e73]: The incident has ended. Chat is read-only.
        - generic [ref=e74]:
          - heading "History 8" [level=2] [ref=e75]:
            - generic [ref=e76]: History
            - generic [ref=e77]: "8"
          - list [ref=e78]:
            - listitem [ref=e79]:
              - generic "2026-12-10T22:20:28.621Z · event inc-471#1" [ref=e80]: 3:50:28 AM
              - generic [ref=e81]: Asha started “E2E 1210222026-5-1 Collab A”
            - listitem [ref=e82]:
              - generic "2026-12-10T22:20:28.621Z · event inc-471#2" [ref=e83]: 3:50:28 AM
              - generic [ref=e84]: Asha joined as lead
            - listitem [ref=e85]:
              - generic "2026-12-10T22:20:29.629Z · event inc-471#3" [ref=e86]: 3:50:29 AM
              - generic [ref=e87]: Ben joined as responder
            - listitem [ref=e88]:
              - generic "2026-12-10T22:20:30.777Z · event inc-471#4" [ref=e89]: 3:50:30 AM
              - generic [ref=e90]: Cara joined as responder
            - listitem [ref=e91]:
              - generic "2026-12-10T22:21:11.841Z · event inc-471#5" [ref=e92]: 3:51:11 AM
              - generic [ref=e93]: "Asha → everyone: Evacuate block C"
            - listitem [ref=e94]:
              - generic "2026-12-10T22:21:14.659Z · event inc-471#6" [ref=e95]: 3:51:14 AM
              - generic [ref=e96]: "Ben → Asha (direct): Asha, I have the keys to the store room"
            - listitem [ref=e97]:
              - generic "2026-12-10T22:21:18.748Z · event inc-471#8" [ref=e98]: 3:51:18 AM
              - generic [ref=e99]: "Cara → everyone: Assembly point marked"
            - listitem [ref=e100]:
              - generic "2026-12-10T22:21:30.860Z · event inc-471#9" [ref=e101]: 3:51:30 AM
              - generic [ref=e102]: Asha ended the incident
          - paragraph [ref=e103]: "Recorded: incident start and end, joins and leaves, markers, messages and drone alerts, in server order. Not recorded: telemetry, video, or brief disconnects. Direct messages you were not part of are not shown."
      - generic [ref=e105]:
        - group "Map view" [ref=e111]:
          - button "2D" [ref=e112] [cursor=pointer]
          - button "3D" [pressed] [ref=e113] [cursor=pointer]
        - generic [ref=e115]:
          - generic [ref=e116]: FPV · Drone 1
          - generic [ref=e117]: live
      - generic [ref=e119]:
        - generic [ref=e120]:
          - heading "Drones 4" [level=2] [ref=e121]:
            - generic [ref=e122]: Drones
            - generic [ref=e123]: "4"
          - list [ref=e124]:
            - listitem [ref=e125] [cursor=pointer]:
              - generic [ref=e126]:
                - generic [ref=e127]: Drone 1
                - generic [ref=e128]:
                  - text: updated just now
                  - generic [ref=e129]: · 100%
              - generic [ref=e130]:
                - generic [ref=e131]: standby
                - generic [ref=e132]: live
            - listitem [ref=e133] [cursor=pointer]:
              - generic [ref=e134]:
                - generic [ref=e135]: Drone 2
                - generic [ref=e136]:
                  - text: updated just now
                  - generic [ref=e137]: · 100%
              - generic [ref=e138]:
                - generic [ref=e139]: standby
                - generic [ref=e140]: live
            - listitem [ref=e141] [cursor=pointer]:
              - generic [ref=e142]:
                - generic [ref=e143]: Drone 3
                - generic [ref=e144]:
                  - text: updated just now
                  - generic [ref=e145]: · 100%
              - generic [ref=e146]:
                - generic [ref=e147]: standby
                - generic [ref=e148]: live
            - listitem [ref=e149] [cursor=pointer]:
              - generic [ref=e150]:
                - generic [ref=e151]: Drone 4
                - generic [ref=e152]:
                  - text: updated just now
                  - generic [ref=e153]: · 100%
              - generic [ref=e154]:
                - generic [ref=e155]: standby
                - generic [ref=e156]: live
          - paragraph [ref=e157]: "Assumption A5: every incident sees all simulator drones."
        - generic [ref=e158]:
          - heading "Drone 1 (drone-1) live" [level=2] [ref=e159]:
            - generic [ref=e160]:
              - text: Drone 1
              - generic [ref=e161]: (drone-1)
            - generic [ref=e162]: live
          - paragraph [ref=e163]: Last update 3:51:48 AM (just now)
          - generic [ref=e164]:
            - generic [ref=e165]:
              - term [ref=e166]: Flight status
              - definition [ref=e167]: standby
            - generic [ref=e168]:
              - term [ref=e169]: Battery
              - definition [ref=e170]: 100 %
            - generic [ref=e171]:
              - term [ref=e172]: Height above take-off
              - definition [ref=e173]: 0.0 m
            - generic [ref=e174]:
              - term [ref=e175]: Altitude ASL
              - definition [ref=e176]: 560.0 m
            - generic [ref=e177]:
              - term [ref=e178]: Horizontal speed
              - definition [ref=e179]: 0.0 m/s
            - generic [ref=e180]:
              - term [ref=e181]: Vertical speed
              - definition [ref=e182]: 0.0 m/s
            - generic [ref=e183]:
              - term [ref=e184]: Latitude
              - definition [ref=e185]: "18.561300"
            - generic [ref=e186]:
              - term [ref=e187]: Longitude
              - definition [ref=e188]: "73.694400"
            - generic [ref=e189]:
              - term [ref=e190]: Heading
              - definition [ref=e191]: 47 °
          - group [ref=e192]:
            - generic "All fields from the simulator" [ref=e193] [cursor=pointer]
```

# Test source

```ts
  1  | import { test, expect, expectNoUnexpectedProblems } from '../../src/support/fixtures.js';
  2  | import { api, refusal } from '../../src/support/api.js';
  3  | import { thresholds } from '../../src/support/thresholds.js';
  4  | 
  5  | /**
  6  |  * Level 3 · Multi-user consistency for chat and markers, with privacy and incident isolation.
  7  |  * Three people share incident A; Dan is alone in incident B. Every item must reach exactly the
  8  |  * people it is meant for, once, in the same order everywhere, credited to its author.
  9  |  */
  10 | test('chat, private messages and markers reach exactly the right people, once, in one order @B-11 @B-12 @B-13', async ({ crew }) => {
  11 |   const a = await crew('Collab A', ['Asha', 'Ben', 'Cara']);
  12 |   const b = await crew('Collab B', ['Dan']);
  13 |   const [asha, ben, cara] = ['Asha', 'Ben', 'Cara'].map((n) => a.get(n));
  14 |   const dan = b.get('Dan');
  15 |   const ids = Object.fromEntries(await Promise.all(a.people.map(async (p) => [p.actor.name, (await p.actor.tokenFor(a.incidentId))!.participantId])));
  16 |   const wait = { timeout: thresholds.propagationMs };
  17 | 
  18 |   await asha.view.chat.send('Evacuate block C');
  19 |   await ben.view.chat.send('Asha, I have the keys to the store room', ['Asha']);
  20 |   await cara.view.markers.place('Assembly point');
  21 |   await cara.view.chat.send('Assembly point marked');
  22 | 
  23 |   await test.step('messages to everyone: each person sees them once, credited to the author', async () => {
  24 |     for (const p of [asha, ben, cara]) {
  25 |       await expect(p.view.chat.byText('Evacuate block C')).toHaveCount(1, wait);
  26 |       await expect(p.view.chat.byText('Assembly point marked')).toHaveCount(1, wait);
  27 |       await expect(p.view.chat.byText('Evacuate block C')).toHaveAttribute('data-author-id', ids.Asha);
  28 |     }
  29 |     await expect(ben.view.chat.byText('Evacuate block C').locator('.chat-author')).toHaveText('Asha');
  30 |   });
  31 | 
  32 |   await test.step('the private message reaches Asha and Ben only', async () => {
  33 |     await expect(asha.view.chat.byText('Asha, I have the keys to the store room')).toHaveCount(1, wait);
  34 |     await expect(ben.view.chat.byText('Asha, I have the keys to the store room')).toHaveCount(1);
  35 |     await expect(asha.view.chat.byText('Asha, I have the keys to the store room')).toHaveAttribute('data-direct', 'true');
  36 |     await expect(cara.view.chat.messages).toHaveCount(2); // the two public messages only
  37 |     await expect(cara.actor.page.getByText('store room')).toHaveCount(0);
  38 |     const caraRecord = JSON.stringify(await api.events(a.incidentId, (await cara.actor.tokenFor(a.incidentId))!.token));
  39 |     expect(caraRecord, 'the text never reaches Cara, not even in her copy of the record').not.toContain('store room');
  40 |   });
  41 | 
  42 |   await test.step('the marker is listed once for everyone, credited to Cara, at the same coordinates', async () => {
  43 |     const lists = await Promise.all([asha, ben, cara].map(async (p) => {
> 44 |       await expect(p.view.markers.rows).toHaveCount(1, wait);
     |                                         ^ Error: expect(locator).toHaveCount(expected) failed
  45 |       return p.view.markers.list();
  46 |     }));
  47 |     expect(lists[0][0].authorId).toBe(ids.Cara);
  48 |     expect(lists[0][0].credit, 'Asha sees it credited to Cara').toBe('Cara');
  49 |     expect(lists[1]).toEqual(lists[0]);
  50 |     expect(lists[2].map((m) => [m.id, m.latitude, m.longitude])).toEqual(lists[0].map((m) => [m.id, m.latitude, m.longitude]));
  51 |     expect(lists[2][0].credit).toBe('You');
  52 |   });
  53 | 
  54 |   await test.step('everyone sees the public messages in the same order', async () => {
  55 |     const order = async (p: typeof asha) => (await p.view.chat.list()).filter((m) => !m.direct).map((m) => m.id);
  56 |     const ref = await order(asha);
  57 |     expect(await order(ben)).toEqual(ref);
  58 |     expect(await order(cara)).toEqual(ref);
  59 |   });
  60 | 
  61 |   await test.step('nothing leaks into incident B', async () => {
  62 |     await expect(dan.view.chat.messages).toHaveCount(0);
  63 |     await expect(dan.view.markers.rows).toHaveCount(0);
  64 |     await expect(dan.actor.page.getByText('Evacuate block C')).toHaveCount(0);
  65 |     const danToken = (await dan.actor.tokenFor(b.incidentId))!.token;
  66 |     expect(await refusal(api.snapshot(a.incidentId, danToken)), 'Dan reading incident A with his B token').toBeGreaterThanOrEqual(400);
  67 |   });
  68 | 
  69 |   expectNoUnexpectedProblems(asha.actor, ben.actor, cara.actor, dan.actor);
  70 | });
  71 | 
```