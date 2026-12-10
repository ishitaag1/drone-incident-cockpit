# Architecture proposal: Live Incident Response on the starter kit

> **Status: proposal, awaiting approval. No code written.**
> Built on the **provisional** matrix in [`traceability-provisional.md`](traceability-provisional.md).
> The official requirements document is still missing and assumptions **A1–A9 are not yet approved**.
> Every place that depends on an assumption is marked `(A#)`. Row keys like `B-09` refer to that matrix.

## 0. Principles

1. **Add, don't replace.** The cockpit at `/`, the simulator, the telemetry topics, the fault controller
   and all existing `data-testid`s stay as they are (B-22). New code lives in new folders and new routes.
2. **One ordered log per incident is the source of truth.** Every incident change is an event with a
   server-assigned sequence number. Live state, history, late join, reconnect and the closed record
   are all derived from that log. One mechanism solves B-14, B-15, B-19 and B-21.
3. **Writes over HTTP, broadcasts over the socket.** HTTP gives each write an explicit success or error
   and is unaffected by socket faults. The socket only pushes events, and a client can always
   re-fetch what it missed.
4. **No new dependencies.** Express, socket.io, React, Zustand, Cesium and vitest cover everything.
   The browser test tool for Part 2 is a separate decision for a later phase.

```
 Browser A/B/C (React)                     Backend :4000 (Express + socket.io)              Simulator
┌─────────────────────────┐  HTTP writes   ┌──────────────────────────────────┐  /sim pub  ┌─────────┐
│ /incidents  lobby       │──────────────► │ incidents/router.ts  (new)       │◄───────────│ drones  │
│ /incidents/:id  page    │                │ incidents/store.ts   (new)       │            └─────────┘
│  incident.store (new)   │◄── socket ──── │  event log + projections         │
│  telemetry.store (reuse)│  IncidentEvent │ incidents/socket.ts  (new rooms) │
│  CesiumMap (+overlays)  │  telemetry     │ socket/server.ts (unchanged API) │
└─────────────────────────┘  topics        │ control/* faults, video (reuse)  │
          │ WebRTC (WHEP, unchanged)       └──────────────────────────────────┘
          ▼ video :8889
```

---

## 1. Frontend structure

| Route | Page | Contents |
|---|---|---|
| `/` | `CockpitPage` | **Unchanged** starter cockpit |
| `/incidents` | `IncidentLobbyPage` (new) | List of active and ended incidents; Start form (title, your name, mocked location (A4)); Join per incident |
| `/incidents/:id` | `IncidentPage` (new) | Join form if you are not in it yet, otherwise the live incident |
| `/incidents/:id/review` | `IncidentReviewPage` (new, Should) | Read-only closed record (B-16) |

`IncidentPage` layout reuses the cockpit's grid and components:

| Area | Component | New / reused |
|---|---|---|
| Top bar | `IncidentHeader`: title, status, elapsed time, `SocketBadge`, Leave, End | new + reuse `SocketBadge` |
| Left | `ParticipantList` (presence per person), `DroneList` (status + freshness pill per drone) | new; `DroneList` modelled on `DeviceList` |
| Centre | `CesiumMap` + incident overlays: participant pins, markers, click-to-place | reuse with extension (see below) |
| Right | `DroneDetailPanel` = `TelemetryPanel` + `VideoTile` + `FreshnessBadge` + recent alerts for **one** drone (B-08) | wraps existing components |
| Bottom-right | `CommsPanel`: tabs **Messages** (all / to selected people) and **Timeline** (history) | new |
| Overlay | `ConnectionBanner` when reconnecting/offline; existing `AlertToasts` | new + reuse |

**State:** a new `incident.store.ts` (Zustand, like the existing store) holds the incident, participants,
markers, messages, timeline and `lastSeq`. Its core is a **pure** `applyEvent(state, event)` reducer,
so it can be unit tested without a browser. The telemetry store gets one addition: a `receivedAt`
timestamp per device and attribute (section 6).

**Map extension.** `syncEntities` in `CesiumMap.tsx` **deletes every entity it does not own** (line ~310),
so markers added to `viewer.entities` would be wiped on the next telemetry tick. Overlays therefore go into
a separate `Cesium.CustomDataSource('incident')`, which `syncEntities` never touches. `CesiumMap` takes an
optional `overlay` prop; the cockpit at `/` passes nothing and behaves exactly as today.

| Why | What could fail | How we test it |
|---|---|---|
| Reuse map, video, telemetry; keep `/` stable | Overlay code breaks the cockpit map; marker entities removed by `syncEntities` | Baseline checks on `/` still pass; marker still present after 30 s of telemetry |
| Pure reducer for incident state | UI and log disagree | Unit tests on `applyEvent`; multi-browser state comparison |

---

## 2. Backend responsibilities and routes

New folder `backend/src/incidents/`, mounted in `app.ts` next to `/api/control`. Nothing existing is
changed except two lines in `app.ts` (mount router, attach socket handlers).

| File | Responsibility |
|---|---|
| `store.ts` | In-memory incidents, append-only event log, projections (participants, markers, messages), idempotency table |
| `router.ts` | REST routes below, input validation, error codes |
| `socket.ts` | Incident rooms on the existing `/` namespace: join room, replay missed events, presence on disconnect |
| `drone-feed.ts` (Should) | Taps simulator `alerts` (TAKEOFF, LANDED, LOW_BATTERY, CRITICAL_BATTERY) into each active incident's timeline |

| Method | Path | Body | Returns | Row |
|---|---|---|---|---|
| GET | `/api/incidents` | | `{ incidents: IncidentSummary[] }` | B-01 |
| POST | `/api/incidents` | `{ title, name, location?, opId }` | `{ incident, participant, token }` | B-01 |
| GET | `/api/incidents/:id` | header `x-participant-token` | `IncidentSnapshot` (state + `lastSeq`) | B-07, B-15 |
| POST | `/api/incidents/:id/join` | `{ name, location?, opId }` | `{ participant, token, snapshot }` | B-02 |
| POST | `/api/incidents/:id/leave` | token | `{ ok }` | B-03 |
| POST | `/api/incidents/:id/end` | token | `{ incident }` | B-04 |
| POST | `/api/incidents/:id/markers` | `{ lat, lon, label?, opId }` | `{ marker }` | B-11 |
| DELETE | `/api/incidents/:id/markers/:markerId` | token | `{ ok }` | B-11 (Should) |
| POST | `/api/incidents/:id/messages` | `{ text, to: 'all' \| string[], opId }` | `{ message }` | B-12, B-13 |
| GET | `/api/incidents/:id/events?after=<seq>` | token | `{ events: IncidentEvent[] }` | B-14, B-19, B-21 |

**Errors:** `400` invalid input, `401` unknown token, `404` unknown incident, `409` incident ended,
`200` with the **original** result when an `opId` is repeated (idempotent retry, not an error).

| Why | What could fail | How we test it |
|---|---|---|
| HTTP writes give a definite answer | UI shows success before the server stored it | UI only marks a marker/message as sent after the `200`; a bug that confirms early must be caught |
| `opId` idempotency | Double click or retry after a dropped response creates duplicates (brief's own example) | Same `opId` twice → one entity; double-click test in browser |
| `409` after end | Contributions slip into a closed record | Post after End → rejected, record unchanged |

---

## 3. Data model (shared types in `protocol/src/index.ts`)

```ts
type IncidentStatus = 'active' | 'ended';
type ParticipantRole = 'lead' | 'responder';                  // (A3)
type Presence = 'online' | 'away' | 'left';                   // (A2)

interface LatLon { latitude: number; longitude: number }

interface Incident {
  id: string;                // 'inc-1', 'inc-2' … (server counter, readable in tests and the record)
  title: string;
  status: IncidentStatus;
  createdAt: number;         // server epoch ms
  createdBy: string;         // participant id
  endedAt: number | null;
  endedBy: string | null;
  location: LatLon | null;
  droneIds: 'all';           // (A5) every simulator drone; a list later if the requirements document says so
}

interface Participant {
  id: string;                // 'p-1' …
  incidentId: string;
  name: string;              // (A1) name only; duplicates allowed, id disambiguates
  role: ParticipantRole;
  location: LatLon | null;   // (A4) mocked per session
  joinedAt: number;
  leftAt: number | null;
  presence: Presence;
  lastSeenAt: number;
}

interface MapMarker {
  id: string; incidentId: string; authorId: string;
  location: LatLon; label: string; createdAt: number; removedAt: number | null;
}

interface ChatMessage {
  id: string; incidentId: string; authorId: string;
  text: string; to: 'all' | string[];      // participant ids for direct messages (B-13)
  createdAt: number;
}

type IncidentEventType =
  | 'incident.started' | 'incident.ended'
  | 'participant.joined' | 'participant.left' | 'participant.presence'
  | 'marker.added' | 'marker.removed'
  | 'message.posted'
  | 'drone.alert';                        // Should: from simulator alerts

interface IncidentEvent {
  seq: number;               // 1, 2, 3 … per incident, no gaps, server-assigned
  incidentId: string;
  type: IncidentEventType;
  at: number;                // server epoch ms
  actorId: string | null;    // null for system/drone events
  data: unknown;             // the Participant / MapMarker / ChatMessage / alert concerned
}

interface IncidentSnapshot {
  incident: Incident; participants: Participant[]; markers: MapMarker[];
  messages: ChatMessage[];   // already filtered to what this participant may see
  lastSeq: number;
}
```

**Drone association.** Drones are not copied into the incident. Their identity is the existing
`deviceId` from the `devices` topic, and telemetry and video keep flowing on the existing topics (B-22).
An incident references drones by id (A5: all of them). History records drone *events* (`drone.alert`),
not every telemetry sample.

**History = the log.** The closed record (B-21) is the full event list of an ended incident.
Participants, markers and messages are projections rebuilt from the log, so they cannot disagree with it.

| Why | What could fail | How we test it |
|---|---|---|
| Server-assigned `seq` and `at` | Clients disagree on order; client clocks are unreliable | All browsers show the same timeline order; record has no seq gaps |
| Readable ids (`inc-1`, `p-3`) | Collisions after restart | Accepted: memory is wiped on restart (A8), counters restart with it |
| `to` on messages | Direct message leaks to others | Third browser's socket log never contains it |

---

## 4. Real-time event flow and recovery

**Rooms.** On the existing `/` namespace, a client emits a new event
`IncidentJoinRoom { incidentId, token, afterSeq }` with an ack. The server checks the token, joins the
socket to room `incident:<id>` and room `participant:<pid>`, replies with the events after `afterSeq`,
and marks the participant `online`.

| Event (server → client) | Sent to | Content |
|---|---|---|
| `IncidentEvent` | `incident:<id>` | One `IncidentEvent`, except direct messages |
| `IncidentEvent` (direct message) | `participant:<pid>` of sender and each recipient | `message.posted` with `to: [...]` |
| `incidents` (topic, retained) | Lobby subscribers via existing `Subscribe` | `IncidentSummary[]` when incidents start or end |
| existing telemetry topics | unchanged | unchanged |

**Ordering and gaps.** The client keeps `lastSeq`. It applies an event only if `seq === lastSeq + 1`,
ignores `seq <= lastSeq` (duplicate), and on a gap calls `GET /events?after=lastSeq` before applying more.

**Reconnect.** The existing `socket-client.ts` already reconnects after kicks and refusals; that logic
stays. It gains a small `onConnect` hook. On every connect the incident page re-sends
`IncidentJoinRoom` with its `lastSeq` and receives exactly what it missed. HTTP writes do not depend on
the socket at all, so work done during a socket outage is not lost.

**Presence (A2).** Socket disconnect → `away` immediately → `left` after a configurable grace period
(default 15 s, `PRESENCE_GRACE_MS`). An explicit Leave → `left` at once.

**Faults.** Incident events are **not** passed through the telemetry `socket-drop` / `socket-delay`
path (those are documented as telemetry faults). They are affected by `socket-kick` and
`socket-refuse`, which is where recovery has to work.

| Why | What could fail | How we test it |
|---|---|---|
| seq-based replay | Lost or doubled markers after a kick; late joiner sees an empty map | Kick between two markers → each browser has exactly 2; late joiner state equals existing state |
| Separate participant room | Direct message broadcast to everyone | Socket recorder on a third client |
| Grace period | Brief network blip shows a person as gone | `socket-refuse 5` → person shown `away`, then `online`, never `left` |

---

## 5. Telemetry and video association

- The UI identifies a drone only by `deviceId`. Every displayed value is read from
  `data[deviceId][attribute]`, which is filled only from the topic `flytbase/{deviceId}/telemetry/{attr}`.
  The topic string is the association. This is the existing design and stays.
- **Video:** the `video` topic of drone N gives `{ url: http://…:8889/<N>/whep }`. `VideoTile` will be keyed by
  `droneId`, so switching drones tears down the old WebRTC session and opens the new one.
  The element exposes `data-drone-id`, and the stream path is checked against it.
- **Incident scope:** with (A5), all drones belong to every incident. If the requirements say otherwise,
  `Incident.droneIds` becomes a list and the drone list filters on it. No telemetry change is needed.

| Why | What could fail | How we test it |
|---|---|---|
| Topic = identity | Data from drone 2 shown under drone 1 (brief example) | Oracle: panel values for N vs simulator state for N while two drones fly different headings |
| Re-key video on switch | Label changes but video doesn't (brief example) | After switching, the WHEP path and frame content belong to the new drone |

---

## 6. Freshness model

**No official thresholds exist yet** (§8.1 is unavailable). Everything below is configuration with
**provisional defaults (A6)**, not invented requirements.

**What is measured, per drone and attribute:**
- `receivedAt`: browser time when the payload arrived (always available, FR-3.3-safe).
- `sourceAt`: the payload's own timestamp **if present** (`global_position.timestamp`,
  `heartbeat.device_heartbeat_timestamp`). Optional; never required.
- age = `now − (sourceAt ?? receivedAt)`, with `sourceAt` used only when within ±2 s of `receivedAt`
  at first sight (simple clock-skew guard). This catches `socket-delay`, where messages arrive steadily
  but late.

**States:**

| State | Meaning | Default rule (configurable) |
|---|---|---|
| `unknown` | No data received yet | nothing received |
| `live` | Current | age ≤ `liveMs` (2000) |
| `delayed` | Arriving, but late or a few updates missed | `liveMs` < age ≤ `staleMs` (5000) |
| `stale` | Too old to trust | age > `staleMs` |
| `offline` | Source known to be gone | socket not connected, **or** backend reports simulator disconnected |

- A clock in the store re-evaluates every 500 ms, because staleness happens when **nothing** arrives.
- **Simulator offline:** the browser cannot see the simulator's connection today. The backend will publish
  a retained `system` topic `{ simulator: 'connected' | 'disconnected' }` (reusing `onSimStatus` in `app.ts`),
  so `sim-offline` gives `offline` instead of a vague stale.
- **Video freshness:** live only while **decoded frames** advance, measured with `requestVideoFrameCallback`
  (fallback: `getVideoPlaybackQuality().totalVideoFrames`). The baseline showed `currentTime` keeps advancing
  during a freeze, which is why the current label lies for ~7 s. Defaults: `videoLiveMs` 2000, `videoStaleMs` 4000.
- **Stale-data handling:** the last value stays visible (an operator still wants to know the last known
  position) but is greyed, labelled with its state and age (“stale · 12 s”), and the map shows a stale drone
  faded with a dashed outline. Stale is **never** shown as live.
- **Where configured:** `frontend/public/config.js` → `window.__config.freshness = { liveMs, staleMs, videoLiveMs, videoStaleMs }`,
  with the same defaults in code. One pure function `freshnessOf(input, now, cfg)` decides everything and is unit tested.

| Why | What could fail | How we test it |
|---|---|---|
| Receive-time based | FR-3.3: field missing → no freshness at all | Unit test with payloads without timestamps |
| Source-time when present | `socket-delay` looks live | Inject `socket-delay 4000` → `delayed`/`stale`, never `live` |
| Frame-based video | Frozen video labelled live | `video-freeze` → not `live` within `videoStaleMs` + 1 s |
| `system` topic | `sim-offline` indistinguishable from a slow drone | `sim-offline` → all drones `offline`, socket badge still connected |

---

## 7. Persistence

**In-memory store in the backend (A8)**, behind a small interface (`IncidentRepo`), matching the starter's
"nothing persists" rule and AGENTS.md's "no database unless the task asks". Consequences, stated openly:

- A backend restart wipes all incidents. With `docker compose watch`, **every backend code edit restarts it.**
  Fine for tests (each run starts clean), annoying while developing.
- **Option (Should, needs approval):** a JSON snapshot of the log written to a mounted folder (`DATA_DIR`),
  loaded on start. Built-in `fs` only, no new dependency, same interface. Only if the requirements document
  asks for the record to survive restarts.
- Browser side: `sessionStorage` holds `{ incidentId, participantId, token }` per tab, so a reload rejoins as
  the same person rather than a duplicate. Separate tabs = separate participants, which is how tests
  simulate several people.

| Why | What could fail | How we test it |
|---|---|---|
| Memory, no DB | Record lost on restart | Documented limitation; optional file snapshot |
| sessionStorage token | Reload creates a second "you" | Reload → participant count unchanged |

---

## 8. Access and roles (simplified, A1, A3)

| Rule | Simplification |
|---|---|
| Anyone who can open the app can start or join an incident | No accounts (A1); brief allows name-only join |
| Join returns an opaque random `token`; writes require it | Identifies a participant, does **not** authenticate a person |
| Creator gets role `lead`, others `responder` | Recorded in the log for attribution |
| Ending: any participant (A3) | If the requirements reserve it for the lead, one check in `router.ts` |
| Direct messages filtered **server-side** | Never sent to non-recipients, not merely hidden in the UI |
| Ended incident is read-only | `409` on every write |

Documented simplifications: no passwords, no TLS, CORS `*`, tokens in memory only, anyone with the
backend URL can read the incident list.

---

## 9. Error, loading, empty and offline states

| Situation | What the user sees | testid hook |
|---|---|---|
| Lobby loading | “Loading incidents…” | `incident-lobby-loading` |
| No incidents | “No active incidents. Start one.” | `incident-lobby-empty` |
| Joining | Join button disabled with spinner until the `200` and the room join both succeed | `join-button` `[disabled]` |
| Join failed | Inline error with reason, button re-enabled | `join-error` |
| Incident not found / ended | Clear message + link to lobby or review | `incident-not-found`, `incident-ended` |
| No drones | “No drones connected” in drone list | `drone-list-empty` |
| No markers/messages yet | Short empty hints | `markers-empty`, `messages-empty` |
| Socket reconnecting | Banner “Reconnecting… data may be out of date”; drones show `offline` | `connection-banner` |
| Write failed (HTTP error) | Message/marker stays marked “not sent” with Retry (same `opId`) | `send-error` |
| Video off / connecting / reconnecting / stale | Existing label plus freshness state | existing `video-state` + `video-freshness` |

---

## 10. Testing hooks without revealing the active bug

**Hooks the product exposes (always, bug or no bug):**
- Stable `data-testid`s on every element above, following the existing `testids.ts` pattern. Existing ids untouched.
- Semantic data attributes: `data-freshness="live|delayed|stale|offline|unknown"`, `data-drone-id`,
  `data-participant-id`, `data-seq`, `data-age-ms`.
- `window.__incidentDebug` (read-only): `mapEntities()` returns what is **actually on the Cesium map**
  (id, kind, lat, lon, style), read from the Cesium entities, not from the store. A bug between store
  and map is still visible. `lastSeq()` returns the client's last applied sequence.
- Ground truth for the test oracle comes from outside the UI: `GET /api/control/state` (simulator) and
  `GET /api/incidents/:id/events` (server log).

**How injected bugs stay hidden from the test runner:**
- Bugs are switched by environment variables read **once at process start** by a single `bugs.ts`
  module per service (backend: `process.env.BUG_*`; frontend: `import.meta.env.VITE_BUG_*`).
- Bug flags are **never** put in `window.__config`, the DOM, `/api/health`, any API response or log line.
  A unit test asserts that `/api/health`, `/api/incidents` and `config.js` contain no `BUG` string.
- Bugs are switched with a script (`scripts/bug.ps1 <name|off>`) that sets the variable and restarts the
  affected container. The test runner only gets URLs. It is never given the bug name and never reads `.env`,
  `bugs.ts` or the bundle.
- The healthy run (all flags off) must report healthy. That is the false-alarm check.

| Why | What could fail | How we test it |
|---|---|---|
| Map hook reads Cesium, not store | Hook says correct while map is wrong | Bug "map uses stale position" must still be caught |
| Flags out of every response | Runner (or an AI agent) reads the active bug and "cheats" | Grep-style unit test for `BUG` in responses and config |

---

## 11. Phased build (each phase separately approved)

| Phase | Delivers | Verification |
|---|---|---|
| P1 | Protocol types, `incidents/store.ts` + reducer, REST routes, unit tests | `npm test`, `npm run typecheck`, curl script |
| P2 | Socket rooms, replay, presence, `system` topic | Unit tests with socket.io-client (as `backend/tests` already does) |
| P3 | Lobby + join + incident page + participant list + map overlays | Two browsers by hand, baseline checks on `/` |
| P4 | Drone detail panel + freshness model + video frame tracking | Fault injection by hand: delay, drop, sim-offline, freeze |
| P5 | Markers, messages, timeline, late join, reconnect | Kick/refuse mid-action, late-join comparison |
| P6+ | Testing system, injected bugs, design doc | Separate plan |

## 12. Decisions needed from you

1. Approve or change assumptions **A1–A9** (A6 freshness defaults matter most).
2. Approve **HTTP writes + socket broadcasts** with seq-based replay (sections 2 and 4).
3. Approve **in-memory persistence**; say whether you want the optional JSON file snapshot.
4. Approve **keeping incident events out of the telemetry drop/delay faults** (section 4).
5. Approve the **new `system` topic** and the small `socket-client.ts` `onConnect` hook as the only
   changes to existing starter code, besides mounting the new router in `app.ts` and adding the overlay prop to `CesiumMap`.
