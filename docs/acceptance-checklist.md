# Acceptance checklist: Prompt 9 integration run

**Date:** 2026-12-10 · **Build:** `51c4879` plus the two fixes listed below (uncommitted at the time of the run)
**Basis:** provisional traceability matrix (`docs/traceability-provisional.md`). The official
*Live Incident Response: Product Requirements* document is still missing, so this is **not** full
acceptance against §6/§7/§8.

**How it was run:** the stack ran in Docker. Two browser sessions were simulated as separate tabs of the
in-app browser (each tab has its own `sessionStorage`): **Asha** at `?lat=18.5613&lon=73.6944` and **Ben** at
`?lat=18.5701&lon=73.7012`. Evidence was read from the page (`data-testid` attributes), from the map's
read-only debug hook (`window.__incidentMap`), from the telemetry store, from API responses, from the
browser console and network log, and from `docker compose logs`.

Status key: **PASS** verified in this run · **FAIL** verified not to meet the criterion ·
**BLOCKED** could not be verified in this run (reason given) · **N/A** not in scope.

## 1. Services

| # | Check | Status | Evidence |
|---|---|---|---|
| 1.1 | All four containers up | PASS | `docker compose ps`: backend (healthy), frontend, simulator, video all `Up` |
| 1.2 | Backend health | PASS | `GET /api/health` → `{"status":"ok","simulator":"connected","video":"up"}` |
| 1.3 | Devices listed | PASS | `GET /api/devices` → dock-1..4, drone-1..4 |
| 1.4 | No faults active at start or end | PASS | `GET /api/control/fault` → `{"faults":[]}` before and after |
| 1.5 | Cockpit (`:4010`) and control panel (`:4000/dashboard`) reachable | PASS | Both HTTP 200 |
| 1.6 | Incident history file in use | PASS | Backend log: `incident history: /data/incidents.jsonl (… replayed, 0 skipped)` |

## 2. Create and join (B-01, B-02, B-07)

| # | Check | Status | Evidence |
|---|---|---|---|
| 2.1 | Asha creates an incident from the lobby form | PASS | `POST /api/incidents` → page `/incidents/inc-4`, "Asha (lead)", sync "updates live" |
| 2.2 | Incident appears in the lobby for a second session | PASS | Ben's lobby listed "Acceptance run · inc-4 · 1 person · active · Join" |
| 2.3 | Ben joins by name | PASS | `POST /api/incidents/inc-4/join` → 200; "Ben (responder)" |
| 2.4 | Both sessions show the same incident and participants | PASS | Both: title "Acceptance run", status `active`; participants `Asha online`, `Ben online` (each marked "you" in their own tab) |

## 3. Drones, telemetry, video (B-06, B-08, B-09, B-22)

| # | Check | Status | Evidence |
|---|---|---|---|
| 3.1 | All 4 drones listed with a freshness state | PASS | `incident-drone-row-drone-1..4`, `data-freshness="live"` for each |
| 3.2 | Map position = telemetry position, per drone | PASS | 6 samples 0.7 s apart: distance between drawn entity and `global_position.position` = **0.000 m** for drone-1..4 |
| 3.3 | A moving drone stays associated | PASS | Drone 2 took off (`POST /api/control/command` takeoff). Map `18.56083145366063, 73.69633481195649` = telemetry; detail panel `18.560831, 73.696335`; label "Drone 2 in_flight" |
| 3.4 | Selecting a drone switches panel, label and the actual stream | PASS | After selecting Drone 2: panel "DRONE 2 (DRONE-2)", video tile `data-drone-id=drone-2`, `data-stream-url=…/drone-2/whep`, playing 1280×720 with advancing time |
| 3.5 | Map imagery and drones render visually | PASS | Screenshot with the pane on screen: satellite imagery, drones, docks, video tile, history |
| 3.6 | 3D drone models and dock icons load on incident pages | **FIXED, BLOCKED for visual re-check** | **Bug found:** on `/incidents/:id` the map requested `assets/…` relative to the page → `/incidents/assets/models/drone-model.glb` returned the app's HTML (`Failed to load model … '<!doctype'`, `Error loading image for billboard`). The cockpit at `/` was not affected. **Fix:** asset URLs now start from the app's base URL. After the fix `/assets/models/drone-model.glb` → `200 model/gltf-binary, 148 332 bytes`; the old nested URL returns `text/html`. The rendered result could not be re-checked: the map only draws while the pane is on screen, and the pane closed when shown (see §8). |
| 3.7 | Freshness under faults (drop, delay, sim-offline, video freeze) | PASS (Prompt 6) | Not repeated here; verified in the Prompt 6 browser run |

## 4. Collaboration (B-11, B-12, B-13)

| # | Check | Status | Evidence |
|---|---|---|---|
| 4.1 | Asha's broadcast reaches Ben once | PASS | Ben: `chat-msg-msg-3` "Hazmat team to gate 2", once |
| 4.2 | Asha's map marker reaches Ben once, same place, attributed | PASS | Both: `marker-row-m-2`, author `p-8` (Asha), `18.56504679689595, 73.69255120255045`; drawn on Ben's map at the same coordinates, labelled "Spill source · Asha" |
| 4.3 | Ben's reply reaches Asha | PASS | Asha: `chat-msg-msg-3`, `chat-msg-msg-4` |
| 4.4 | Sender sees an honest state, nothing left pending | PASS | Asha: 0 pending rows after the echo; own message labelled "sent" |
| 4.5 | Direct messages only reach recipients | PASS (Prompt 7/8) | Not repeated here; verified with three sessions in Prompts 7 and 8 |

## 5. Refresh and history (B-14, B-15, B-19)

| # | Check | Status | Evidence |
|---|---|---|---|
| 5.1 | Ben reloads: same participant, no second join | PASS | After reload: "Ben (responder)"; Asha still sees 2 participants |
| 5.2 | State recovered after reload | PASS | Ben: 2 messages, 1 marker (also drawn), sync "updates live" |
| 5.3 | History recovered and identical in both sessions | PASS | Both: `inc-4#1 … inc-4#6`, same order |
| 5.4 | Simulator drone alerts recorded in history | PASS | Live: History showed "drone-2 info: Drone 2 taking off" after the takeoff command |
| 5.5 | History survives a backend restart | PASS (Prompt 8) | Not repeated here; verified in Prompt 8 (9 events replayed, identical after reload) |

## 6. Leave and end (B-03, B-04, B-16, B-20)

| # | Check | Status | Evidence |
|---|---|---|---|
| 6.1 | Ben leaves; Asha sees it | PASS | `POST …/leave`; Asha: `Ben left`; Ben: "You left 'Acceptance run'" |
| 6.2 | A participant who left cannot write | PASS | Ben's token, `POST …/messages` → **403** `participant_left` |
| 6.3 | Asha ends the incident (two-step confirm) | PASS | `POST …/end`; status `ended`; chat, marker, Leave and End controls gone; history `#7 Ben left`, `#8 Asha ended the incident` |
| 6.4 | No writes after the end | PASS | Asha's token, `POST …/messages` → **409** `incident_ended` |
| 6.5 | Someone who left before the end can review it | PASS | Ben's reload → "Review: you left at 7:02:18 PM…", 8 history events, read-only |
| 6.6 | The "you left" page reflects an end that happened meanwhile | **FIXED** | **Bug found:** Ben's "You left" page still offered **Join again** after the incident ended (that page gets no live updates). **Fix:** "Join again" re-checks the incident's status first, so an ended incident shows "This incident has ended" instead of a join form. Covered by a new test, which fails without the fix |

## 7. No regression in the starter kit

| # | Check | Status | Evidence |
|---|---|---|---|
| 7.1 | Cockpit `/` | PASS | `socket connected`, rows `device-row-drone-1..4`, video `live`, battery `100 %`, map canvas present |
| 7.2 | Control panel `/dashboard` | PASS | Simulator running (tick 13 982, 1x), 4 drones with take off/land/video/remove, fault section, log; no console errors |
| 7.3 | Control API | PASS | takeoff and land on drone-2 → `{"ok":true}`; Drone 2 flew (85 %, 30 m, 10 m/s) and was then landed |
| 7.4 | Automated checks | PASS | `npm run typecheck` clean; `npm test` **137 passed** (backend 40, simulator 13, frontend 74, protocol 10) |

## 8. Console, network and logs

| Source | Result |
|---|---|
| Backend logs | No errors or warnings. Every incident write appears as `POST /api/incidents/…` |
| Frontend, simulator, video logs (last 10 min) | No errors |
| Browser console: expected noise | `401` from Cesium World Terrain → "using flat terrain" (no ion token; known since the baseline). React Router v7 future-flag warnings (starter kit) |
| Browser console: real errors | Model and dock-icon load failures on incident pages → **fixed** (3.6) |
| Network | All incident API calls 2xx except the deliberate 403 and 409 checks; `drone-N/whep` → 201 |
| Environment | The in-app browser pane closed by itself twice, a few seconds after being brought on screen, ending both test sessions. The run continued with the pane hidden. A hidden pane pauses map rendering, which is why a "black map" appears and 3D assets aren't loaded |

## 9. Fixes made in this run

1. `frontend/src/components/CesiumMap.tsx`: map asset URLs (drone models, dock icons) now start from the
   app's base URL instead of the current page, so they also load on `/incidents/:id`.
2. `frontend/src/pages/IncidentPage.tsx`: "Join again" on the "you left" page re-checks the incident's status.
   Test: `frontend/src/pages/incident-pages.test.tsx`.

## 10. Unfinished requirements and known gaps

| Item | State |
|---|---|
| Official requirements document (§6, §7, §8) | **Missing.** Everything here is traced to the provisional matrix and approved assumptions A1–A9 |
| B-05: see where the other participants are | **FAIL.** Mocked locations (`?lat=&lon=`) are stored with each participant but are **not drawn on the map** or shown in the participant list |
| Presence: away/offline | **Not implemented.** Closing a tab never marks the person away. Incidents `inc-2` and `inc-3` still show "2 people", although both tabs were closed |
| B-10: sharing | **Not implemented.** Undefined in the brief |
| B-18: device requirements | **Not verified.** The layout stacks below 1100 px (A7), but no tablet or phone run has been done |
| B-20: access roles | **Simplified (A1, A3).** Name-only join; any participant may end |
| B-23: tolerance to changed telemetry fields | **Partial.** The detail panel lists unknown fields generically, but there is no browser test with a changed simulator schema |
| B-24: §6 moments | **Cannot be traced** until the document is available |
| Marker removal | API exists, no UI (who may remove isn't specified) |
| Part 2: user-level testing system, injected bugs, design document, video | **Not started** |
| Visual re-check of 3.6 | **Blocked** in this run. To check by hand: open an incident with the pane or browser visible; drones should show as 3D models and docks as icons, with no "Failed to load model" in the console |

## Manual steps to re-run

```powershell
docker compose up --build -d
```

1. Open `http://localhost:4010/incidents?lat=18.5613&lon=73.6944`, start an incident as Asha.
2. In a second window (or another browser), open the incident's link with `?lat=18.5701&lon=73.7012` and join as Ben.
3. Check both show the same title, status and two participants; drones live; selecting a drone switches the video.
4. Asha: send a message, then **Mark a spot on the map** → click the map → label → Send. Ben sees both once.
5. Reload Ben's window: still Ben, same messages, marker and history.
6. Ben: Leave. Asha: End incident → Confirm. Reload Ben's window: read-only review.
7. Open `http://localhost:4010/` and `http://localhost:4000/dashboard`: unchanged.
