# Traceability matrix: PROVISIONAL

> **Status: provisional. Not full traceability.**
> The official document *Live Incident Response: Product Requirements* has not been provided.
> Every row below comes only from the assignment brief (`FlytBase Software Assignment - Campus.pdf`)
> and the starter-kit docs (`README.md`, `docs/reference.md`, `AGENTS.md`), plus what was observed in
> [`baseline.md`](baseline.md).
>
> - Section numbers (§6, §7.1–§7.5, §8, §8.1, §9) and the IDs `FR-3.1` and `FR-3.3` are the only
>   requirement identifiers that appear in the brief. No other requirement IDs are used.
> - Row keys such as `B-01` or `F-03` are **local row numbers for this document only**. They are not
>   requirement IDs and must be replaced by the real IDs once the requirements document is available.
> - Anything the brief does not state is marked **ASSUMPTION** and needs approval before it is built.
> - §6 (moments) and the detail of §8 (including the §8.1 freshness state names and thresholds) are
>   **not traceable at all** yet: the brief names them but does not describe them.

## Legend

**Priority**: **Must** = needed for the 2-day MVP and for the demo; **Should** = valuable, do it if
time allows; **Later** = not in this assignment window or undefined until the requirements document is available.

**Test level** (from the brief): L1 = Visual / Responsive / Functional UI / End-to-end;
L2 = API and data / Map and geospatial / Video and media / Telemetry;
L3 = Real-time and multi-user / State and persistence / Network and recovery / Performance /
Long-running / Usability / Accessibility / Security and permissions / Audit and history.

**Test methods** (planned; nothing is built yet):

| Code | Method |
|---|---|
| UI | Browser test driving the real product as one user (e.g. Playwright) |
| MU | Several isolated browser contexts acting as different participants at once |
| API | HTTP calls against the backend, compared with what the UI shows |
| ORC | Oracle check: compare what the UI shows with ground truth from the simulator (`GET /api/control/state`) or the incident service |
| SOCK | Headless socket client that records the event stream (order, duplicates, latency) |
| FLT | Environment fault via `POST /api/control/fault`, then check the user-visible effect and recovery |
| VID | Video check from inside the page: frames actually advancing (`requestVideoFrameCallback` / `getVideoPlaybackQuality`), not just `currentTime` |
| BUG | Injected product bug switched on by a flag; the suite must catch it without being told which one is on |

**Evidence**: Playwright trace and video, screenshots at the assertion point, captured socket log,
JSON result per check with expected vs observed values and timestamps.

---

## 1. Requirement rows (from the brief)

### 1a. What it is and what it needs

| Row | Source | Short title (brief wording) | Persona / scenario | Expected user-visible behaviour | Component / API / event / data | Priority (reason) |
|---|---|---|---|---|---|---|
| B-01 | §7.1 | Starting an incident | Person first on scene of e.g. an industrial-site fire opens a shared space | Can create an incident and is placed inside it as its first participant | Incident service (backend, in memory); `POST` create route; incident page route in frontend; `Incident` type in protocol | Must: nothing else exists without it |
| B-02 | §7.1 | Joining an incident | Responder "joins in seconds", like a Meet link | Picks an open incident (or opens its link), enters a name, is inside within seconds; appears exactly once in the participant list. Join button disabled while joining (brief example) | Join route + socket room per incident; participant identity. **ASSUMPTION A1:** name-only join, no auth (brief allows this simplification) | Must: core flow and the brief's own example bug |
| B-03 | §7.1 | Leaving an incident | Participant done with their part | Leaves; disappears from everyone's participant list; incident continues for others | Leave route/event; disconnect handling. **ASSUMPTION A2:** a closed tab counts as leaving after a grace period | Must |
| B-04 | §7.1 | Ending an incident | Person running the response closes it | Incident marked ended for everyone; no new contributions; becomes a closed record | End route; state transition `active → ended`. **ASSUMPTION A3:** any participant may end it (access rules unknown, see B-20) | Must |
| B-05 | §7.2 | Shared live picture: participants | Everyone needs to see who is involved and "where the other people are" | Live participant list; each participant shown on the map at their (mocked) location; updates without reload | Participant presence events; location per participant. **ASSUMPTION A4:** location is mocked per browser session (brief allows) | Must |
| B-06 | §7.2 | Shared live picture: drones | All participants work from the same picture | Every participant sees the same drones at the same positions within a small time tolerance | Existing telemetry topics (`global_position` etc.) reused per incident. **ASSUMPTION A5:** an incident shows all simulator drones (no drone-to-incident assignment yet) | Must |
| B-07 | §7.2 | Shared live picture: the incident itself | Everyone needs the same incident context | Incident name, status, start time and (if set) location visible to all and kept in sync | Incident state broadcast on the incident room | Must |
| B-08 | §7.3 | Everything about a drone in one place | Participant focuses on one drone | One panel per drone: status, position, telemetry, video, alerts together; switching drones switches *all* of it, video included | Reuse `TelemetryPanel`, `VideoTile`, store; new drone-detail panel | Must |
| B-09 | §7.3 + §8.1 | Drone data shown with its freshness | Participant must know whether what they see is current | Each drone's data and video carries a visible freshness state; stale data never looks live | Client-side receive timestamps per topic; freshness function; video frame-progress tracking. **ASSUMPTION A6:** state names and thresholds (see §3) | Must: the hardest and most-tested area |
| B-10 | §7.4 | Sharing | Participant contributes something to the shared picture | **Undefined in brief.** Possibly sharing a drone view or a snapshot with others | Unknown until the requirements document is available | Later: cannot be specified without the document |
| B-11 | §7.4 | Pointing at places | "Look here": mark a spot on the map | Participant places a marker; everyone else sees it once, quickly, at the same place, attributed to its author | Marker create event, ordered and stored in incident log; map entity | Must: named in the brief's multi-user example |
| B-12 | §7.4 | Talking to everyone | Broadcast an update to the whole incident | Message appears once, in order, attributed, for all participants | Message event in incident log | Must |
| B-13 | §7.4 | Talking to particular people | Send to selected participants only | Only chosen recipients (and sender) see it; others never do | Targeted delivery by participant id; server-side filtering | Should: needed for §7.4, but builds on B-12 |
| B-14 | §7.5 | History | Participant wants to see what happened so far | Ordered timeline of incident events (joins, leaves, markers, messages, drone events) with time and author | Append-only event log per incident with sequence numbers | Must: underpins late join and record |
| B-15 | §7.5 | Late joining | Someone joins 20 minutes in | Late joiner immediately sees current participants, markers, messages and history, not an empty picture | Snapshot + log replay on join | Must: classic multi-user failure point |
| B-16 | §7.5 | Review | After the incident, someone reviews it | Ended incident can be opened read-only with its full record | Read-only view of the closed log | Should |
| B-17 | §8 / §8.1 | Freshness requirements | Same as B-09, across the whole product | Freshness states applied consistently to telemetry, position on map, video and the socket link | Shared freshness model in frontend; socket status | Must |
| B-18 | §8 | Device requirements | Responders on different devices | **Undefined in brief.** Likely usable on laptop and tablet/phone widths | **ASSUMPTION A7:** responsive layout down to tablet width | Should: L1 Responsive UI category exists |
| B-19 | §8 | Network requirements | Responders "often on poor networks" | Brief interruptions recover automatically with no lost work, no duplicates and correct state; user sees connection state honestly | Socket reconnect (exists) + resubscribe to incident room + resync from log; idempotent client message ids | Must: brief names network recovery directly |
| B-20 | §8 | Access requirements | Who may join, end, see what | **Undefined in brief.** | **ASSUMPTION A1/A3** until the document is available | Later beyond name-only join |
| B-21 | §8 | Record requirements | The closed record must be trustworthy | Closed record complete, in order, correctly attributed | Same event log as B-14; server-assigned sequence and timestamp. **ASSUMPTION A8:** in memory only, lost on restart (starter has no persistence) | Must for in-memory record; persistence Later |
| B-22 | FR-3.1, §9 | Common simulator interface | Product consumes drone data | Product gets drone data only through the starter's socket telemetry | Existing `Subscribe` / topics; no direct simulator access | Must: already provided, must not be broken |
| B-23 | FR-3.3 | Not depending on fixed telemetry fields | Simulator fields change | Product keeps working (and shows unknown fields sensibly) if fields are added, renamed or missing | Defensive rendering; generic field list in drone panel; test by changing simulator output | Should: brief suggests testing it by changing the simulator |
| B-24 | §6 | Moments the product must handle | **Unknown** | **Cannot be traced.** The brief says §6 is the best source of test scenarios | Needs the document | Blocked |

### 1b. How it will be proven

| Row | Acceptance criteria (observable) | Level / method | Evidence |
|---|---|---|---|
| B-01 | After Start, creator sees incident page with their name as sole participant; incident appears in list for a second browser | L1 UI, L1 E2E | Trace, screenshot of both browsers |
| B-02 | Second browser joins within 3 s (ASSUMPTION threshold); both lists show 2 entries; a double-click on Join still yields exactly one entry | L1 UI, L3 MU, BUG | Trace showing click timing, participant lists from both contexts |
| B-03 | After Leave, the leaver is gone from the other participant's list within 3 s; the leaver no longer receives updates | L3 MU | Participant lists before/after, SOCK log |
| B-04 | After End, all contexts show "ended" within 3 s; posting a marker or message is refused | L1 E2E, L3 MU | Screenshots, rejected API response |
| B-05 | Each context shows every participant once, at their mocked location (within map tolerance) | L2 Map, L3 MU | Map entity positions read from page vs mocked inputs |
| B-06 | For each drone, position shown in every context matches simulator state within tolerance (ASSUMPTION: 15 m or one update interval) | L2 Map, ORC, MU | Per-drone table: UI position vs `/api/control/state`, timestamps |
| B-07 | Incident name/status identical in all contexts; a status change reaches all within 3 s | L3 MU | Screenshots, SOCK log |
| B-08 | Selecting drone N shows N's name in panel header *and* video label *and* video stream path; telemetry values match N's topic payloads | L1 Functional, L2 Telemetry, VID | Panel text, video URL/frame check, payload log |
| B-09 | Live data shows live state; with `socket-drop 100` or `sim-offline`, state turns stale within threshold; on recovery it returns to live; never "live" while stale | L2 Telemetry, L3 Network, FLT, ORC | Timeline of displayed state vs injected fault window |
| B-10 | Not defined | — | — |
| B-11 | Marker placed in A appears in B and C exactly once, at the same coordinates, attributed to A, within 3 s | L3 MU, L2 Map, BUG | Marker lists from all contexts with timestamps |
| B-12 | Message from A appears once in B and C, same order in every context | L3 MU | Message lists, SOCK log |
| B-13 | Direct message from A to B visible to A and B, never to C (checked in UI and on C's socket) | L3 MU, L3 Security | C's socket log shows no copy |
| B-14 | Timeline lists every action performed in the test, in order, each attributed correctly | L3 Audit and history | Test's action log vs displayed timeline |
| B-15 | Context D joining after N actions shows the same participants, markers, messages and history as existing contexts | L3 MU, L3 State | Diff of D's state vs A's state |
| B-16 | Ended incident opens read-only with the full timeline; no input controls | L3 Audit, L1 UI | Screenshot, timeline diff |
| B-17 | See B-09, plus map markers of stale drones are visibly marked stale | L2 Map, L2 Video, L3 Network | Screenshots with state labels |
| B-18 | Layout usable at desktop and tablet widths: no overlapping controls, key panels reachable | L1 Responsive | Screenshots at two viewport sizes |
| B-19 | During `socket-kick` / short `socket-refuse`, a marker sent before and after is neither lost nor duplicated; UI shows reconnecting then live | L3 Network, FLT, MU, BUG | Marker counts before/after, SOCK log, badge timeline |
| B-20 | Not defined beyond A1/A3 | — | — |
| B-21 | Record after End contains every event, in sequence order, with correct authors; no gaps in sequence numbers | L3 Audit, API | Record JSON vs test action log |
| B-22 | Existing cockpit at `/` still passes the baseline checks; starter unit tests still pass | L1 E2E, regression | Baseline check output, `npm test` output |
| B-23 | With an extra field added and one optional field removed in simulator output, drone panel still renders and does not crash | L2 Telemetry | Screenshot, console log free of errors |
| B-24 | Blocked | — | — |

---

## 2. Starter-kit capabilities and environment faults

These are provided by the starter. The product must behave correctly when they happen.

| Row | Capability / fault (`kind`) | What the starter does | Expected product behaviour (provisional) | Test method | Priority |
|---|---|---|---|---|---|
| S-01 | Take off / land (`POST /api/control/command`) | Drone climbs to 30 m, flies 10 m/s; land returns to dock | Incident view shows status and position change for every participant | ORC, MU | Must |
| S-02 | Add / remove drone (`POST/DELETE /api/control/drones`) | `devices` topic re-sent | New drone appears / removed drone disappears for all; removed drone's details do not linger as live | ORC, MU | Should |
| S-03 | Video start / stop (`POST /api/control/video`) | `video` topic `{enabled,url}` | Video shown as off when stopped, never as live | VID | Must |
| F-01 | `socket-kick` | All browser sockets disconnected once | Reconnects, rejoins incident room, no lost or duplicate contributions | FLT, MU, SOCK | Must |
| F-02 | `socket-refuse` (default 15 s) | Handshakes refused | Shows reconnecting; drone data marked stale; full resync after | FLT | Must |
| F-03 | `socket-delay` (value ms) | Telemetry delayed + jitter | Data shown as late/stale when beyond threshold, not as live | FLT, ORC | Must |
| F-04 | `socket-drop` (value %) | Telemetry messages dropped (not `devices`) | At 100 %, data goes stale; at partial %, no wrong values attributed | FLT, ORC | Must |
| F-05 | `sim-offline` (default 15 s) | Simulator disconnected | All drone data goes stale while socket itself stays connected; distinguishes "server fine, drones silent" | FLT | Must |
| F-06 | `video-freeze` (default 10 s) | Stream removed silently | Video shown as not live within a few seconds. **Baseline finding:** today it stays "live" ~7 s | FLT, VID | Must |
| F-07 | `video-stutter` | 3 fps | Optionally shown as degraded | FLT, VID | Should |
| F-08 | `video-degrade` | 320x180, 80 kbit/s | Optionally shown as degraded | FLT, VID | Should |
| F-09 | `video-flicker` | Restart every N s | Label tracks reality each cycle, no stuck state | FLT, VID | Should |

Note: `socket-delay` and `socket-drop` use `Math.random()` in the backend, so test runs under these
faults must assert on outcomes and windows, not exact message counts.

---

## 3. Assumptions needing your approval

| ID | Assumption | Why needed |
|---|---|---|
| A1 | Join is name-only; no accounts or passwords | Brief explicitly allows; access rules (§8) unknown |
| A2 | A participant whose socket is gone for >15 s is shown as left (or "away") | Network drops must not instantly remove people |
| A3 | Any participant can end an incident | Access rules unknown |
| A4 | Participant location is mocked per browser session (e.g. query param or chosen on join) | Brief allows simulated participants |
| A5 | Every incident sees all simulator drones | Drone assignment rules unknown |
| A6 | Freshness states **live / delayed / stale / offline** with thresholds: live ≤ 2 s since last update, delayed 2–5 s, stale > 5 s, offline when the source is known disconnected. Video: live only while decoded frames advance | §8.1 names and thresholds are unknown. **This is the most important assumption to replace with the real §8.1** |
| A7 | Supported widths: desktop and tablet | §8 device requirements unknown |
| A8 | Incidents and records live in backend memory only and are lost on restart | Starter has no database; AGENTS.md says not to add one unless required |
| A9 | Incident features live in the existing frontend under new routes; the cockpit at `/` stays unchanged | Brief allows either; reuses map, video and telemetry code |

---

## 4. Scope

### 4a. 2-day minimum viable scope

The 2 days cover the product, the testing system, injected bugs, the design document and the video,
so the product half has to stay thin.

**Day 1: product**
1. Incident service and event log in backend (B-01..B-04, B-14, B-21 in memory).
2. Incident page: lobby, name-only join, participant list, shared map with drones and participants (B-02, B-05..B-07).
3. Drone detail panel with freshness for telemetry and video (B-08, B-09, B-17).
4. Markers and broadcast messages (B-11, B-12); late join via snapshot + log (B-15); reconnect resync (B-19).

**Day 2: testing system, bugs, write-up**
5. Browser test harness with multi-context participants, oracle checks against simulator state, socket recorder, fault driver and evidence bundle.
6. Scenarios covering Must rows plus F-01..F-06.
7. 4–6 switchable injected bugs spanning levels (e.g. double join, duplicate marker after reconnect, stale data shown as live, video label not following selected drone, wrong author in record, late joiner missing markers).
8. Healthy-baseline run (no bug on → product reported healthy), then the 2-page design document and the 5-minute video.

### 4b. Stretch scope (only after MVP is green)

- B-13 direct messages, B-16 review view, B-18 responsive layout checks, B-23 field-change resilience.
- F-07..F-09 degraded-video states; S-02 add/remove drone across participants.
- AI-agent exploratory pass that judges screens by meaning, run only on failure or on demand to keep cost down.
- Performance and long-running checks (many drones, long session memory/track growth).
- Persistence of records across restart (changes A8).

### 4c. Not planned

B-10 sharing, B-20 access control and B-24 §6 moments stay blocked until the requirements document arrives.

---

## 5. Dependencies

```
B-22 (starter telemetry) ─┐
B-01 start ── B-02 join ──┼─ B-05/B-07 shared picture ── B-11/B-12 contribute ── B-14 history ── B-15 late join
                          │                                                          └─ B-21 record ── B-16 review
B-06 drones ── B-08 drone panel ── B-09/B-17 freshness
B-19 network recovery depends on B-14 (log + sequence numbers) for resync without duplicates
Testing system depends on stable data-testid hooks and a ground-truth oracle (simulator state + incident log)
```

---

## 6. High-risk requirements

| Area | Rows | Risk | Mitigation |
|---|---|---|---|
| Map accuracy | B-05, B-06, S-01 | Cesium renders in WebGL, so pixel checks are flaky; positions may lag one update; terrain falls back to flat (401 in baseline) | Assert on entity positions exposed by the page, compared with simulator state and a tolerance; screenshots only as evidence |
| Video freshness | B-08, B-09, F-06 | Baseline shows frozen video labelled "live" for ~7 s because `currentTime` keeps advancing | Track decoded frames, not `currentTime`; test with `video-freeze` |
| Live telemetry | B-06, B-09, F-03, F-04, F-05 | Only `global_position` carries a timestamp; drop/delay are random; `sim-offline` leaves the browser socket connected | Freshness based on receive time per topic; assert on windows, not exact counts |
| Multi-user state | B-02, B-05, B-11, B-12, B-15 | Races, duplicates, ordering differences between clients | Server-assigned sequence numbers, client message ids for idempotency, multi-context tests comparing states |
| Network recovery | B-19, F-01, F-02 | Existing client re-subscribes to topics but knows nothing about incident rooms; work sent while offline can be lost or doubled | Rejoin + resync from last sequence number on reconnect; test with kick/refuse mid-action |
| Requirements gap | B-10, B-20, B-24, A6 | Tests could check the wrong behaviour | Replace this provisional matrix as soon as the document is available |
