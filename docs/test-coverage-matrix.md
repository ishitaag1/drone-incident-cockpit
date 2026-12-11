# User-level test coverage matrix (provisional)

Tests in `e2e/` drive the running product in real browsers. Requirement IDs (B-xx, S-xx) are the
**provisional** ones from `docs/traceability-provisional.md`: the official requirements document is
still missing, so this matrix cannot claim full traceability, and every timing or distance limit is
an approved assumption kept in `e2e/src/support/thresholds.ts`.

**Last full run** (`npm run baseline`, 2026-12-10, healthy stack, after fixing F-1 and F-2):
41 tests. **40 passed, 0 failed, 1 skipped.** The skipped test is the opt-in backend-restart check,
which passes when run with `E2E_ALLOW_RESTART=1`.

Status key:
- **Implemented**: a test exercises it through the UI and checks against a source of truth.
- **Partial**: tested, with a stated gap.
- **Not covered**: no test.
- **Blocked**: cannot be tested yet, with the reason.

## Level 1: what one person sees and does

| Area | Test (file › test) | Req | Source of truth | Status |
|---|---|---|---|---|
| Status indicators | `status-indicators` › workspace shows incident, connection, drones, map, video as healthy | B-07, B-09 | Simulator drone list; video frames counted by an independent probe | Implemented |
| Starter cockpit still works | `status-indicators` › original cockpit | B-22 | Simulator drone count | Implemented |
| Responsive layout | `responsive` › usable at 1440×900, 1280×800, 1024×768, 768×1024 | B-18 | Geometry: no sideways scroll, panels inside the window, controls not covered | Implemented (desktop/tablet per A7; **phones not covered**, excluded by A7) |
| Start incident | `incident-start` › starts and lands as only participant; empty form refused | B-01, B-07 | Incident API snapshot | Implemented |
| Validation | `controls-validation` › empty name, empty chat, marker cancel, End needs confirm, unknown id | B-02, B-04, B-11, B-12 | Incident API (nothing created or changed) | Implemented |
| Full workflow | `end-to-end-workflow` › start → drone → message → marker → end → review | B-01, B-04, B-08, B-11, B-12, B-16 | Incident events API | Implemented |

## Level 2: does the displayed information match live data?

| Area | Test | Req | Source of truth | Status |
|---|---|---|---|---|
| API and data consistency | `api-data-consistency` › what Ben sees matches the server, item for item | B-01, B-11, B-12, B-14 | Snapshot and events read with the viewer's own token | Implemented |
| Map: drone positions | `map-geospatial` › every drone drawn where the simulator has it, including one in flight | B-06, S-01 | `GET /api/control/state`, bracketed before and after each read; WGS-84 haversine; 0.5 m still / 15 m moving | **Partial**: compares the drawn entity position, not screen pixels; horizontal only |
| Map: markers | `map-geospatial` › marker drawn exactly where stored, for author and others | B-11 | Stored marker (API) | Implemented |
| Map: participants' locations | none | B-05 | n/a | **Blocked**: the product does not draw participants on the map (acceptance FAIL, Prompt 9) |
| Video identity | `video-freshness` › selecting a drone switches the actual stream | B-08 | Video element's drone id and stream URL, plus frames counted and pixels changing | Implemented |
| Video freshness | `video-freshness` › a frozen stream is reported as frozen, then recovers | B-09, B-17 | `video-freeze` fault, plus the independent frame/pixel probe | Implemented |
| Telemetry: right drone | `telemetry` › each drone's panel shows that drone's own values | B-08 | Simulator state per drone | Implemented |
| Telemetry: stale and recovery | `telemetry` › updates stop → delayed → stale, "last known" → live | B-09, B-17 | `socket-drop 100` fault and A6 thresholds | Implemented |
| Telemetry: simulator offline | `telemetry` › disconnected with warning, then recover | B-09 | `sim-offline` fault | Implemented |
| Telemetry: out of order | `telemetry` › an older update arriving late never replaces a newer one | B-09 | Frames injected at the browser's network boundary, with a control and a sentinel frame | Implemented |
| Telemetry: changed or missing fields | `telemetry` › missing, renamed and extra fields shown honestly, nothing breaks | B-23 | Frames altered at the network boundary | Implemented (found F-1, now fixed) |

## Level 3: across people, time, failures and load

| Area | Test | Req | Source of truth | Status |
|---|---|---|---|---|
| Multi-user: participants | `multi-user-join` › second person joins (triple click); both see both, once | B-02, B-05 (list), B-07 | Incident API | Implemented |
| Multi-user: chat, private messages, markers, isolation | `collaboration` › reach exactly the right people, once, in one order | B-11, B-12, B-13 | Each viewer's own events API; a token for another incident | Implemented |
| Persistence: refresh, leave page and return | `persistence` › keeps identity, chat, markers, history | B-14, B-15 | The viewer's state before and after | Implemented |
| Persistence: late join | `persistence` › late joiner sees prior context except private messages | B-15 | Events API (private message is a hidden placeholder) | Implemented |
| Persistence: backend restart | `persistence` › history survives a backend restart | B-14, B-21 | Events API before and after `docker compose restart backend` | Implemented, **opt-in** (`E2E_ALLOW_RESTART=1`); passed when run |
| Recovery: server kicks connections | `recovery` › both reconnect and miss nothing | B-19 | `socket-kick` fault | Implemented |
| Recovery: a person loses network | `recovery` › catches up on everything once; offline message sent once | B-19, B-15 | Browser offline plus websocket cut at the network boundary; that person runs in their own browser process | Implemented |
| Recovery: map code fails to load | `recovery` › rest of the page still works; "Try again" restores the map | B-19, B-07 | Map download failed on purpose, then allowed | Implemented (found F-2, now fixed) |
| Performance: latency and burst | `performance` › messages arrive quickly; 20-message burst complete and in order | B-12 | Timed from the request leaving the browser to it appearing on the other screen | Implemented (p95 budget 2 s is an assumption) |
| Long-running use | `performance` › session left open stays live, no memory growth | B-09 | Drone freshness every 5 s; JS heap after forced GC | **Partial**: 45 s by default (`E2E_SOAK_SECONDS`), not hours |
| Usability and accessibility | `accessibility` › every control named, states in text; join and chat by keyboard only | B-18 | Browser-computed accessible names | **Partial**: no colour-contrast or screen-reader check, no axe audit |
| Security and permissions | `security-permissions` › outsiders see nothing; tokens don't cross incidents; no posting after leaving or after end | B-20, B-03, B-04, B-16 | API status codes (401/403/409), plus UI | Implemented, for the approved simple model only (A1/A3, no roles) |
| Audit and history | `audit-history` › complete, ordered, gap-free, attributed; leaver can review | B-14, B-21 | Events API for 3 viewers | Implemented, for the event types the product records |

## Not covered or blocked overall

| Item | Why |
|---|---|
| §6 moments (B-24), official §7/§8 thresholds | **Blocked**: the requirements document is missing |
| Sharing (B-10) | **Blocked**: not defined by the brief |
| Participants on the map (B-05, map part) | **Blocked**: not built |
| Away/offline presence | **Not covered**: not built (closed tabs still count as present) |
| Phone layouts | **Not covered**: outside A7 |
| Video degrade, stutter, flicker faults | **Not covered**: only `video-freeze` is tested |
| `socket-delay`, `socket-refuse` faults | **Not covered** |
| Marker removal | **Not covered**: there's no UI control for it |
| Visual and pixel-level map correctness | **Not covered**: see the Partial note on map positions |

## Findings from these tests

| ID | Finding | State |
|---|---|---|
| F-1 | A position update with no latitude made the map throw `DeveloperError` on every redraw (200+ script errors). | **Fixed** (`telemetry/coords.ts` guard). Test passes. |
| F-2 | If the map's code fails to download (network blip while loading), the whole incident page goes blank: header, chat and participants vanish. There was no error boundary around the lazily loaded map. | **Fixed** (`components/SafeMap.tsx`: the map area shows "could not be loaded" with Try again; used by the incident page and the cockpit). Test passes. |
| O-1 | The first message after joining took about 8 s from click to request (page busy loading the map); later ones about 0.5 s. Delivery itself is fast. | Observation, recorded as evidence and not asserted |

## Flakiness controls and blind spots

- **Retries:** none. Waits are for meaningful states, with limits; no fixed sleeps in assertions. The only timed windows are measurements: the video probe, the soak sampling, and the warm-up before the memory check.
- **Moving truth:** map comparisons bracket the truth before and after each read, and wait for the next simulator tick between samples.
- **Telemetry injection:** the drone's real frames are held back while injecting, and a sentinel frame proves the injected one was processed.
- **Settled start:** a multi-person test starts acting only once every person's map is
  drawing drones, like a responder who waits for their screen to load. Clicks made while
  several 3D maps were starting at once on this 8 GB laptop sometimes waited over 10 s. The
  machine was swapping (0.5 GB of RAM free), which no single real user experiences. How quickly
  a page becomes usable is measured separately (performance tests and observation O-1). The
  offline test still gives the disconnected person their own browser process, because people
  in one browser share its network service.
- **Time budget:** each extra person adds 30 s to the test's overall time limit. Product limits
  asserted inside tests, such as the 3 s delivery limit, are unchanged.
- **Real bursts:** "impatient" clicks are sent as one real burst (`clickCount`), not as clicks
  spaced about a second apart.
- **State between tests:**
  - every test creates and ends its own incident;
  - faults are cleared, and the clearing is verified;
  - the simulator is reset after any test that flew a drone;
  - one worker by default.
- **Blind spots:**
  - the map is checked through entity positions, not pixels;
  - audio isn't checked;
  - accessibility checks are basic;
  - load is a few people, not dozens;
  - the soak is short.
