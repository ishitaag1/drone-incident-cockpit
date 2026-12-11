# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: level-2\api-data-consistency.spec.ts >> what Ben sees matches the server record, item for item @B-01 @B-11 @B-12 @B-14
- Location: tests\level-2\api-data-consistency.spec.ts:11:1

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
      - text: / E2E 1210221700-1-1 Data consistency ended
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
          - paragraph [ref=e16]: Ended at 3:47:26 AM by Asha. Read-only.
          - generic [ref=e17]:
            - term [ref=e18]: ID
            - definition [ref=e19]: inc-458
            - term [ref=e20]: Started
            - definition [ref=e21]: 3:47:03 AM by Asha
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
                - generic [ref=e33]: lead · joined 3:47:03 AM
              - generic [ref=e34]: online
            - listitem [ref=e35]:
              - generic [ref=e36]:
                - generic [ref=e37]: Ben
                - generic [ref=e38]: responder · joined 3:47:04 AM
              - generic [ref=e39]: online
        - generic [ref=e40]:
          - heading "Markers 1" [level=2] [ref=e41]:
            - generic [ref=e42]: Markers
            - generic [ref=e43]: "1"
          - list [ref=e44]:
            - listitem "Show on map" [ref=e45] [cursor=pointer]:
              - generic [ref=e46]:
                - generic [ref=e47]: Tanker staging
                - generic [ref=e48]: You · 3:47:14 AM · 18.56130, 73.69440
        - generic [ref=e49]:
          - heading "Chat 2" [level=2] [ref=e50]:
            - generic [ref=e51]: Chat
            - generic [ref=e52]: "2"
          - list [ref=e53]:
            - listitem [ref=e54]:
              - generic [ref=e55]:
                - generic [ref=e56]: You
                - generic [ref=e57]: 3:47:13 AM
                - generic "Stored by the server in the incident log. Read receipts are not supported." [ref=e58]: sent
              - generic [ref=e59]: Water tanker arriving at gate 2
            - listitem [ref=e60]:
              - generic [ref=e61]:
                - generic [ref=e62]: Ben
                - generic [ref=e63]: 3:47:15 AM
              - generic [ref=e64]: Copy, clearing the road
          - paragraph [ref=e65]: The incident has ended. Chat is read-only.
        - generic [ref=e66]:
          - heading "History 7" [level=2] [ref=e67]:
            - generic [ref=e68]: History
            - generic [ref=e69]: "7"
          - list [ref=e70]:
            - listitem [ref=e71]:
              - generic "2026-12-10T22:17:03.018Z · event inc-458#1" [ref=e72]: 3:47:03 AM
              - generic [ref=e73]: Asha started “E2E 1210221700-1-1 Data consistency”
            - listitem [ref=e74]:
              - generic "2026-12-10T22:17:03.018Z · event inc-458#2" [ref=e75]: 3:47:03 AM
              - generic [ref=e76]: Asha joined as lead
            - listitem [ref=e77]:
              - generic "2026-12-10T22:17:04.364Z · event inc-458#3" [ref=e78]: 3:47:04 AM
              - generic [ref=e79]: Ben joined as responder
            - listitem [ref=e80]:
              - generic "2026-12-10T22:17:13.280Z · event inc-458#4" [ref=e81]: 3:47:13 AM
              - generic [ref=e82]: "Asha → everyone: Water tanker arriving at gate 2"
            - listitem [ref=e83]:
              - generic "2026-12-10T22:17:14.991Z · event inc-458#5" [ref=e84]: 3:47:14 AM
              - generic [ref=e85]: Asha marked “Tanker staging” at 18.56130, 73.69440
            - listitem [ref=e86]:
              - generic "2026-12-10T22:17:15.584Z · event inc-458#6" [ref=e87]: 3:47:15 AM
              - generic [ref=e88]: "Ben → everyone: Copy, clearing the road"
            - listitem [ref=e89]:
              - generic "2026-12-10T22:17:26.553Z · event inc-458#7" [ref=e90]: 3:47:26 AM
              - generic [ref=e91]: Asha ended the incident
          - paragraph [ref=e92]: "Recorded: incident start and end, joins and leaves, markers, messages and drone alerts, in server order. Not recorded: telemetry, video, or brief disconnects. Direct messages you were not part of are not shown."
      - generic [ref=e94]:
        - group "Map view" [ref=e100]:
          - button "2D" [ref=e101] [cursor=pointer]
          - button "3D" [pressed] [ref=e102] [cursor=pointer]
        - generic [ref=e104]:
          - generic [ref=e105]: FPV · Drone 1
          - generic [ref=e106]: live
      - generic [ref=e108]:
        - generic [ref=e109]:
          - heading "Drones 4" [level=2] [ref=e110]:
            - generic [ref=e111]: Drones
            - generic [ref=e112]: "4"
          - list [ref=e113]:
            - listitem [ref=e114] [cursor=pointer]:
              - generic [ref=e115]:
                - generic [ref=e116]: Drone 1
                - generic [ref=e117]:
                  - text: updated just now
                  - generic [ref=e118]: · 100%
              - generic [ref=e119]:
                - generic [ref=e120]: standby
                - generic [ref=e121]: live
            - listitem [ref=e122] [cursor=pointer]:
              - generic [ref=e123]:
                - generic [ref=e124]: Drone 2
                - generic [ref=e125]:
                  - text: updated just now
                  - generic [ref=e126]: · 100%
              - generic [ref=e127]:
                - generic [ref=e128]: standby
                - generic [ref=e129]: live
            - listitem [ref=e130] [cursor=pointer]:
              - generic [ref=e131]:
                - generic [ref=e132]: Drone 3
                - generic [ref=e133]:
                  - text: updated just now
                  - generic [ref=e134]: · 100%
              - generic [ref=e135]:
                - generic [ref=e136]: standby
                - generic [ref=e137]: live
            - listitem [ref=e138] [cursor=pointer]:
              - generic [ref=e139]:
                - generic [ref=e140]: Drone 4
                - generic [ref=e141]:
                  - text: updated just now
                  - generic [ref=e142]: · 100%
              - generic [ref=e143]:
                - generic [ref=e144]: standby
                - generic [ref=e145]: live
          - paragraph [ref=e146]: "Assumption A5: every incident sees all simulator drones."
        - generic [ref=e147]:
          - heading "Drone 1 (drone-1) live" [level=2] [ref=e148]:
            - generic [ref=e149]:
              - text: Drone 1
              - generic [ref=e150]: (drone-1)
            - generic [ref=e151]: live
          - paragraph [ref=e152]: Last update 3:47:29 AM (just now)
          - generic [ref=e153]:
            - generic [ref=e154]:
              - term [ref=e155]: Flight status
              - definition [ref=e156]: standby
            - generic [ref=e157]:
              - term [ref=e158]: Battery
              - definition [ref=e159]: 100 %
            - generic [ref=e160]:
              - term [ref=e161]: Height above take-off
              - definition [ref=e162]: 0.0 m
            - generic [ref=e163]:
              - term [ref=e164]: Altitude ASL
              - definition [ref=e165]: 560.0 m
            - generic [ref=e166]:
              - term [ref=e167]: Horizontal speed
              - definition [ref=e168]: 0.0 m/s
            - generic [ref=e169]:
              - term [ref=e170]: Vertical speed
              - definition [ref=e171]: 0.0 m/s
            - generic [ref=e172]:
              - term [ref=e173]: Latitude
              - definition [ref=e174]: "18.561300"
            - generic [ref=e175]:
              - term [ref=e176]: Longitude
              - definition [ref=e177]: "73.694400"
            - generic [ref=e178]:
              - term [ref=e179]: Heading
              - definition [ref=e180]: 47 °
          - group [ref=e181]:
            - generic "All fields from the simulator" [ref=e182] [cursor=pointer]
```

# Test source

```ts
  1  | import { test, expect, expectNoUnexpectedProblems } from '../../src/support/fixtures.js';
  2  | import { api } from '../../src/support/api.js';
  3  | import { LobbyPage } from '../../src/pages/lobby.js';
  4  | 
  5  | /**
  6  |  * Level 2 · API and data consistency: every list a person sees (lobby, participants, chat,
  7  |  * markers, history) holds exactly what the server's records hold for that person: same ids,
  8  |  * same authors, same coordinates, same order. Source of truth: the backend's HTTP API, read
  9  |  * with that person's own token.
  10 |  */
  11 | test('what Ben sees matches the server record, item for item @B-01 @B-11 @B-12 @B-14', async ({ crew }) => {
  12 |   const { incidentId, title, get } = await crew('Data consistency', ['Asha', 'Ben']);
  13 |   const asha = get('Asha');
  14 |   const ben = get('Ben');
  15 | 
  16 |   await asha.view.chat.send('Water tanker arriving at gate 2');
  17 |   await asha.view.markers.place('Tanker staging');
  18 |   await ben.view.chat.send('Copy, clearing the road');
  19 |   await expect(ben.view.chat.messages).toHaveCount(2);
> 20 |   await expect(ben.view.markers.rows).toHaveCount(1);
     |                                       ^ Error: expect(locator).toHaveCount(expected) failed
  21 | 
  22 |   const token = (await ben.actor.tokenFor(incidentId))!.token;
  23 |   const snap = await api.snapshot(incidentId, token);
  24 |   const names = new Map(snap.participants.map((p) => [p.id, p.name]));
  25 | 
  26 |   await test.step('participants', async () => {
  27 |     const shown = (await ben.view.visibleParticipants()).map((p) => p.name).sort();
  28 |     expect(shown).toEqual(snap.participants.map((p) => p.name).sort());
  29 |   });
  30 | 
  31 |   await test.step('chat: ids, authors, text and order', async () => {
  32 |     const shown = await ben.view.chat.list();
  33 |     expect(shown.map((m) => [m.id, m.authorId, m.text])).toEqual(snap.messages.map((m) => [m.id, m.authorId, m.text]));
  34 |     // Attribution as displayed: the author's name, or "You" for Ben's own.
  35 |     expect(shown.map((m) => m.author)).toEqual(snap.messages.map((m) => (m.authorId === snap.participants.find((p) => p.name === 'Ben')!.id ? 'You' : names.get(m.authorId))));
  36 |   });
  37 | 
  38 |   await test.step('markers: id, author, label and exact coordinates', async () => {
  39 |     const shown = await ben.view.markers.list();
  40 |     const live = snap.markers.filter((m) => m.removedAt === null);
  41 |     expect(shown.map((m) => [m.id, m.authorId, m.label, m.latitude, m.longitude])).toEqual(
  42 |       live.map((m) => [m.id, m.authorId, m.label ?? 'Marker', m.location.latitude, m.location.longitude]),
  43 |     );
  44 |     expect(shown[0].credit).toBe('Asha');
  45 |   });
  46 | 
  47 |   await test.step('history: same events, same sequence numbers, same actors', async () => {
  48 |     const events = await api.events(incidentId, token);
  49 |     await expect.poll(async () => (await ben.view.history.list()).length).toBe(events.length);
  50 |     const shown = await ben.view.history.list();
  51 |     expect(shown.map((e) => [e.seq, e.type, e.actorId || null, e.at])).toEqual(events.map((e) => [e.seq, e.type, e.actorId, e.at]));
  52 |   });
  53 | 
  54 |   await test.step('lobby summary', async () => {
  55 |     const summary = (await api.incidents()).find((i) => i.id === incidentId)!;
  56 |     const lobby = new LobbyPage(ben.actor);
  57 |     await lobby.open();
  58 |     await expect(lobby.row(incidentId)).toContainText(title);
  59 |     await expect(lobby.row(incidentId)).toContainText(summary.status);
  60 |     await expect(lobby.row(incidentId)).toContainText(`${summary.participantCount} people`);
  61 |   });
  62 | 
  63 |   expectNoUnexpectedProblems(asha.actor, ben.actor);
  64 | });
  65 | 
```