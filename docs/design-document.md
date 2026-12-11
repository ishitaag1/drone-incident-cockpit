# Live Incident Response: design document (DRAFT — rewrite in your own words)

## 1. How I structured the build and directed the agent
I worked with one coding agent (Claude Code, Opus 5.5) through numbered prompts, each one a phase
with a gate: inspect → requirements traceability → architecture proposal (approved before code) →
incident lifecycle → shared workspace → collaboration → history → integration run → test harness
→ Level 1–3 tests → injected bugs → detection experiment. A standing rule set (prompt 0) forced it
to inspect before editing, keep the starter kit intact, never claim untested work, never weaken a
test, and report files/commands/results after every phase. I approved every assumption and every
change to starter code; when the agent hit an ambiguity (persistence, review access) it asked.
I reviewed after each phase ("is everything in prompt N done?") and committed myself.

**Requirements gap.** The official requirements document was not available to me, so I built
against the brief plus nine written, approved assumptions (A1–A9, e.g. name-only join, freshness
live ≤ 2 s / stale > 5 s). All requirement IDs are therefore provisional (B-01…B-24), and §6
moments are reported as blocked rather than guessed.

## 2. Product architecture and simplifications
Built inside the starter kit: React + Cesium frontend, Express + socket.io backend, simulator and
MediaMTX unchanged. **One ordered event log per incident** is the core: every change (start, join,
leave, message, marker, end, drone alert) is an event with a server sequence number and server
time. Writes go over HTTP with a client operation ID (retries are idempotent); events are
broadcast over the socket to that incident's room. Clients apply events strictly in sequence; a
gap triggers a fetch of the missing range, and a reconnect resumes from the last sequence seen —
so nothing is lost or applied twice. Private messages are filtered on the server (non-recipients
get a same-sequence placeholder, so their stream has no gap). History is an append-only JSON-lines
file replayed on start, so it survives restarts. Telemetry freshness is one pure function used
everywhere (configurable thresholds); video "live" means new frames are actually being decoded,
not that the player clock moves. **Simplifications:** name-only join with a per-tab token; any
participant may end; every incident sees all drones; desktop/tablet only; participants'
locations are stored but **not drawn on the map** (an open gap).

## 3. Testing system: architecture and what "correct" means
Playwright drives real Chrome against the running stack; each simulated person is a separate
browser (like separate devices) with a mocked location. Tests assert **meaning, checked against an
independent source of truth**, never pixels or copy:
- **Map:** read where Cesium actually placed each drone and compare to the simulator's own state
  (haversine; 0.5 m still, 15 m moving, bracketed before/after because the truth moves).
- **Video:** an independent probe counts presented frames and pixel changes; a label is never trusted.
- **Telemetry:** a "tap" on the browser's socket can hold, inject, reorder or alter frames, so
  out-of-order, missing and renamed fields are tested deterministically.
- **Multi-user/history:** every person's screen is compared with what the server returns to that
  person's own token (so leaks and redaction are checked from the right viewpoint).
- **Faults:** the starter kit's fault API (dropped telemetry, socket kick, simulator offline,
  frozen video) creates the situation; the test checks the product's honest reaction.
Each failure leaves a screenshot per person, a trace, expected-vs-actual, and a per-person
timestamped log with console errors and failed requests, plus JSON, HTML and Markdown reports.

## 4. Coverage (41 browser tests)
Level 1 (14): status indicators, cockpit regression, 4 viewport sizes, validation, full workflow.
Level 2 (10): API/UI consistency, drone and marker positions vs. truth, stream identity and
freeze detection, telemetry association, stale/offline states, out-of-order and changed fields.
Level 3 (17): 3–4-person chat/markers/private messages and incident isolation, refresh/late join/
backend restart, kick and network-loss recovery, map-load failure, latency/burst/45 s soak,
accessibility basics, permissions (401/403/409), audit completeness and attribution.
Full matrix with partial/not covered/blocked: `docs/test-coverage-matrix.md`. The tests found two
real product bugs (map crash on a position without latitude; blank page when the map code fails
to download) — both fixed.

## 5. Injected bugs
Seven switchable defects (env var `PRODUCT_DEFECTS`, off = healthy path unchanged), chosen to span
levels: **D1** double-click join adds the person twice; **D2** stopped telemetry still shows live;
**D3** a flying drone stays at its take-off point on the map; **D4** frozen video still "live";
**D5** a marker never reaches others live; **D6** after reconnecting, the first missed message is
silently lost; **D7** history credits a marker to the lead instead of its author. The harness is
blind: no test reads a flag, a guard test fails if `e2e/` mentions one, and the operator script
strips the variable from the runner's environment. Each defect alone was caught by the unchanged
suite. Controlled experiment, the same 41 tests each time: **A** healthy, 0 failures. **B** D2 on: 1
failure, "drones never leave live after telemetry stops". **C** D5 on: 7 failures, all "another
person never sees the marker", across Levels 2 and 3. **D** healthy after reset, 0 failures.

## 6. Keeping cost and flakiness down
No retries (they would hide real intermittent bugs); deterministic waits for meaningful states
with bounded timeouts; no fixed sleeps in assertions; every test creates and ends its own
incident and verifies fault clean-up. Flakiness found was diagnosed, not masked: e.g. several 3D
maps in one shared browser starved each other's GPU process (clicks waited >10 s) — fixed by one
browser per person; Chrome's offline mode does not close an open websocket — the tap cuts it.
Cost: plain scripted Playwright, no model calls at test time; ~9 minutes for the whole suite.

## 7. Tools and models
Claude Code (desktop app) with Claude Opus 5.5 as the only coding agent; its built-in browser for
manual acceptance runs; Playwright 1.65 + Chrome; Vitest (≈170 unit tests); Docker Compose.

## 8. With two more weeks
Get the real requirements and re-trace every test; draw participants on the map and add presence
(away/offline); an LLM-driven exploratory agent that reads §6 moments and proposes new journeys,
with failures turned into scripted tests; visual map checks from screen pixels; the remaining
faults (socket delay/refuse, video degrade/stutter); phone layouts; longer soaks and more users.
