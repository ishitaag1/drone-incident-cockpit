# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: level-3\audit-history.spec.ts >> the record is complete, ordered, gap-free and correctly attributed for everyone @B-14 @B-21
- Location: tests\level-3\audit-history.spec.ts:11:1

# Error details

```
Error: expect(received).toEqual(expected) // deep equality

- Expected  - 4
+ Received  + 0

@@ -18,14 +18,10 @@
    Array [
      "message.posted",
      "p-722",
    ],
    Array [
-     "marker.added",
-     "p-723",
-   ],
-   Array [
      "message.posted",
      "p-721",
    ],
    Array [
      "participant.left",

Call Log:
- Timeout 10000ms exceeded while waiting on the predicate
```

# Page snapshot

```yaml
- generic [ref=e3]:
  - banner [ref=e4]:
    - generic [ref=e5]:
      - link "Incidents" [ref=e6] [cursor=pointer]:
        - /url: /incidents?lat=18.5613&lon=73.6944
      - text: / E2E 1210221921-4-1 Audit ended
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
          - paragraph [ref=e16]: Ended at 3:50:06 AM by Cara. Read-only.
          - generic [ref=e17]:
            - term [ref=e18]: ID
            - definition [ref=e19]: inc-470
            - term [ref=e20]: Started
            - definition [ref=e21]: 3:49:43 AM by Asha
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
                - generic [ref=e33]: lead · joined 3:49:43 AM
              - generic [ref=e34]: online
            - listitem [ref=e35]:
              - generic [ref=e36]:
                - generic [ref=e37]: Cara
                - generic [ref=e38]: responder · joined 3:49:46 AM
              - generic [ref=e39]: online
          - heading "Left" [level=2] [ref=e40]
          - list [ref=e41]:
            - listitem [ref=e42]:
              - generic [ref=e43]:
                - generic [ref=e44]: Ben
                - generic [ref=e45]: responder · joined 3:49:44 AM · left 3:50:05 AM
              - generic [ref=e46]: left
        - generic [ref=e47]:
          - heading "Markers 0" [level=2] [ref=e48]:
            - generic [ref=e49]: Markers
            - generic [ref=e50]: "0"
          - list [ref=e51]:
            - listitem [ref=e52]: No markers yet.
        - generic [ref=e53]:
          - heading "Chat 2" [level=2] [ref=e54]:
            - generic [ref=e55]: Chat
            - generic [ref=e56]: "2"
          - list [ref=e57]:
            - listitem [ref=e58]:
              - generic [ref=e59]:
                - generic [ref=e60]: Ben
                - generic [ref=e61]: 3:50:00 AM
              - generic [ref=e62]: Ben here, on scene
            - listitem [ref=e63]:
              - generic [ref=e64]:
                - generic [ref=e65]: You
                - generic [ref=e66]: to Cara
                - generic [ref=e67]: 3:50:05 AM
                - generic "Stored by the server in the incident log. Read receipts are not supported." [ref=e68]: sent
              - generic [ref=e69]: Cara, take the north side
          - paragraph [ref=e70]: The incident has ended. Chat is read-only.
        - generic [ref=e71]:
          - heading "History 8" [level=2] [ref=e72]:
            - generic [ref=e73]: History
            - generic [ref=e74]: "8"
          - list [ref=e75]:
            - listitem [ref=e76]:
              - generic "2026-12-10T22:19:43.051Z · event inc-470#1" [ref=e77]: 3:49:43 AM
              - generic [ref=e78]: Asha started “E2E 1210221921-4-1 Audit”
            - listitem [ref=e79]:
              - generic "2026-12-10T22:19:43.051Z · event inc-470#2" [ref=e80]: 3:49:43 AM
              - generic [ref=e81]: Asha joined as lead
            - listitem [ref=e82]:
              - generic "2026-12-10T22:19:44.072Z · event inc-470#3" [ref=e83]: 3:49:44 AM
              - generic [ref=e84]: Ben joined as responder
            - listitem [ref=e85]:
              - generic "2026-12-10T22:19:46.295Z · event inc-470#4" [ref=e86]: 3:49:46 AM
              - generic [ref=e87]: Cara joined as responder
            - listitem [ref=e88]:
              - generic "2026-12-10T22:20:00.707Z · event inc-470#5" [ref=e89]: 3:50:00 AM
              - generic [ref=e90]: "Ben → everyone: Ben here, on scene"
            - listitem [ref=e91]:
              - generic "2026-12-10T22:20:05.690Z · event inc-470#7" [ref=e92]: 3:50:05 AM
              - generic [ref=e93]: "Asha → Cara (direct): Cara, take the north side"
            - listitem [ref=e94]:
              - generic "2026-12-10T22:20:05.870Z · event inc-470#8" [ref=e95]: 3:50:05 AM
              - generic [ref=e96]: Ben left
            - listitem [ref=e97]:
              - generic "2026-12-10T22:20:06.293Z · event inc-470#9" [ref=e98]: 3:50:06 AM
              - generic [ref=e99]: Cara ended the incident
          - paragraph [ref=e100]: "Recorded: incident start and end, joins and leaves, markers, messages and drone alerts, in server order. Not recorded: telemetry, video, or brief disconnects. Direct messages you were not part of are not shown."
      - generic [ref=e102]:
        - group "Map view" [ref=e108]:
          - button "2D" [ref=e109] [cursor=pointer]
          - button "3D" [pressed] [ref=e110] [cursor=pointer]
        - generic [ref=e112]:
          - generic [ref=e113]: FPV · Drone 1
          - generic [ref=e114]: live
      - generic [ref=e116]:
        - generic [ref=e117]:
          - heading "Drones 4" [level=2] [ref=e118]:
            - generic [ref=e119]: Drones
            - generic [ref=e120]: "4"
          - list [ref=e121]:
            - listitem [ref=e122] [cursor=pointer]:
              - generic [ref=e123]:
                - generic [ref=e124]: Drone 1
                - generic [ref=e125]:
                  - text: updated just now
                  - generic [ref=e126]: · 100%
              - generic [ref=e127]:
                - generic [ref=e128]: standby
                - generic [ref=e129]: live
            - listitem [ref=e130] [cursor=pointer]:
              - generic [ref=e131]:
                - generic [ref=e132]: Drone 2
                - generic [ref=e133]:
                  - text: updated just now
                  - generic [ref=e134]: · 100%
              - generic [ref=e135]:
                - generic [ref=e136]: standby
                - generic [ref=e137]: live
            - listitem [ref=e138] [cursor=pointer]:
              - generic [ref=e139]:
                - generic [ref=e140]: Drone 3
                - generic [ref=e141]:
                  - text: updated just now
                  - generic [ref=e142]: · 100%
              - generic [ref=e143]:
                - generic [ref=e144]: standby
                - generic [ref=e145]: live
            - listitem [ref=e146] [cursor=pointer]:
              - generic [ref=e147]:
                - generic [ref=e148]: Drone 4
                - generic [ref=e149]:
                  - text: updated just now
                  - generic [ref=e150]: · 100%
              - generic [ref=e151]:
                - generic [ref=e152]: standby
                - generic [ref=e153]: live
          - paragraph [ref=e154]: "Assumption A5: every incident sees all simulator drones."
        - generic [ref=e155]:
          - heading "Drone 1 (drone-1) live" [level=2] [ref=e156]:
            - generic [ref=e157]:
              - text: Drone 1
              - generic [ref=e158]: (drone-1)
            - generic [ref=e159]: live
          - paragraph [ref=e160]: Last update 3:50:19 AM (just now)
          - generic [ref=e161]:
            - generic [ref=e162]:
              - term [ref=e163]: Flight status
              - definition [ref=e164]: standby
            - generic [ref=e165]:
              - term [ref=e166]: Battery
              - definition [ref=e167]: 100 %
            - generic [ref=e168]:
              - term [ref=e169]: Height above take-off
              - definition [ref=e170]: 0.0 m
            - generic [ref=e171]:
              - term [ref=e172]: Altitude ASL
              - definition [ref=e173]: 560.0 m
            - generic [ref=e174]:
              - term [ref=e175]: Horizontal speed
              - definition [ref=e176]: 0.0 m/s
            - generic [ref=e177]:
              - term [ref=e178]: Vertical speed
              - definition [ref=e179]: 0.0 m/s
            - generic [ref=e180]:
              - term [ref=e181]: Latitude
              - definition [ref=e182]: "18.561300"
            - generic [ref=e183]:
              - term [ref=e184]: Longitude
              - definition [ref=e185]: "73.694400"
            - generic [ref=e186]:
              - term [ref=e187]: Heading
              - definition [ref=e188]: 47 °
          - group [ref=e189]:
            - generic "All fields from the simulator" [ref=e190] [cursor=pointer]
```

# Test source

```ts
  1  | import { test, expect, expectNoUnexpectedProblems } from '../../src/support/fixtures.js';
  2  | import { api } from '../../src/support/api.js';
  3  | 
  4  | /**
  5  |  * Level 3 · Audit and history: after a realistic sequence of actions by three people, the
  6  |  * record lists every action exactly once, in order, with no gaps, credited to the right person,
  7  |  * with non-decreasing server times, and every person's view of it agrees with the server.
  8  |  * Only the event types the product implements are checked (see docs/architecture-proposal.md);
  9  |  * this does not claim the record captures anything else (e.g. drone commands or video changes).
  10 |  */
  11 | test('the record is complete, ordered, gap-free and correctly attributed for everyone @B-14 @B-21', async ({ crew }) => {
  12 |   const { incidentId, get } = await crew('Audit', ['Asha', 'Ben', 'Cara']);
  13 |   const [asha, ben, cara] = ['Asha', 'Ben', 'Cara'].map((n) => get(n));
  14 |   const id = async (p: typeof asha) => (await p.actor.tokenFor(incidentId))!.participantId;
  15 |   const who = { Asha: await id(asha), Ben: await id(ben), Cara: await id(cara) };
  16 | 
  17 |   await ben.view.chat.send('Ben here, on scene');
  18 |   await cara.view.markers.place('Water source');
  19 |   await asha.view.chat.send('Cara, take the north side', ['Cara']);
  20 |   await ben.view.leave();
  21 |   await expect(asha.view.presentCount).toHaveText('2 present');
  22 |   await cara.view.end();
  23 | 
  24 |   const expected: Array<[string, string]> = [
  25 |     ['incident.started', who.Asha],
  26 |     ['participant.joined', who.Asha],
  27 |     ['participant.joined', who.Ben],
  28 |     ['participant.joined', who.Cara],
  29 |     ['message.posted', who.Ben],
  30 |     ['marker.added', who.Cara],
  31 |     ['message.posted', who.Asha],
  32 |     ['participant.left', who.Ben],
  33 |     ['incident.ended', who.Cara],
  34 |   ];
  35 | 
  36 |   await test.step('the server record (read as Asha)', async () => {
  37 |     const events = await api.events(incidentId, (await asha.actor.tokenFor(incidentId))!.token);
  38 |     expect(events.map((e) => [e.type, e.actorId])).toEqual(expected);
  39 |     expect(events.map((e) => e.seq), 'sequence numbers 1..N, no gaps').toEqual(expected.map((_, i) => i + 1));
  40 |     // Event ids are derived as "<incident>#<seq>" (the product's eventId()); they must be unique.
  41 |     expect(new Set(events.map((e) => `${e.incidentId}#${e.seq}`)).size, 'unique event ids').toBe(events.length);
  42 |     for (let i = 1; i < events.length; i++) expect(events[i].at, `time of #${i + 1}`).toBeGreaterThanOrEqual(events[i - 1].at);
  43 |   });
  44 | 
  45 |   await test.step('Asha and Cara see that same record on screen, in the same order', async () => {
  46 |     for (const p of [asha, cara]) {
> 47 |       await expect.poll(async () => (await p.view.history.list()).map((e) => [e.type, e.actorId])).toEqual(expected);
     |                                                                                                    ^ Error: expect(received).toEqual(expected) // deep equality
  48 |     }
  49 |     const a = await asha.view.history.list();
  50 |     const c = await cara.view.history.list();
  51 |     expect(c.map((e) => [e.seq, e.id, e.at])).toEqual(a.map((e) => [e.seq, e.id, e.at]));
  52 |     expect(a.map((e) => e.id), 'ids shown are the server ids').toEqual(a.map((e) => `${incidentId}#${e.seq}`));
  53 |     // Entries are written for people: each names who did it.
  54 |     expect(a.find((e) => e.type === 'marker.added')!.text).toContain('Cara');
  55 |     expect(a.find((e) => e.type === 'participant.left')!.text).toContain('Ben');
  56 |   });
  57 | 
  58 |   await test.step('Ben, who took part but left, can review the ended record; the private message stays hidden', async () => {
  59 |     await ben.view.open();
  60 |     await expect(ben.actor.page.getByTestId('incident-review-banner')).toBeVisible();
  61 |     // The private message (Asha → Cara, entry #7) is left out of Ben's view; his server record
  62 |     // keeps the slot as a hidden placeholder, so it has no gap.
  63 |     await expect.poll(async () => (await ben.view.history.list()).map((e) => e.type)).toEqual(expected.filter((_, i) => i !== 6).map(([t]) => t));
  64 |     const benRecord = await api.events(incidentId, (await ben.actor.tokenFor(incidentId))!.token);
  65 |     expect(benRecord.map((e) => e.type)).toEqual(expected.map(([t], i) => (i === 6 ? 'redacted' : t)));
  66 |     await expect(ben.actor.page.getByText('take the north side')).toHaveCount(0);
  67 |   });
  68 | 
  69 |   expectNoUnexpectedProblems(asha.actor, ben.actor, cara.actor);
  70 | });
  71 | 
```