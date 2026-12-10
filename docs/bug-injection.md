# Injected product defects

Seven realistic defects (D1–D7) can be switched on in the product, to show that the browser test
harness in `e2e/` finds real failures. They are **product bugs we added on purpose**, not
environment faults.

| | Environment faults (starter kit) | Injected product defects (this doc) |
|---|---|---|
| What | Bad conditions: telemetry dropped, sockets kicked, simulator offline, video frozen | Mistakes in our own code that a team could plausibly ship |
| Switched by | The tests, via `POST /api/control/fault`, as the situation under test | The operator, before a run, via `PRODUCT_DEFECTS` |
| Known to the tests? | Yes: "when updates stop, the screen must say so" | **No.** The tests run the same checks every time |

## The defects

| ID | What a responder sees | Why it matters | Where (one guarded branch each) |
|---|---|---|---|
| D1 | Double-clicking **Join** lists the same person twice and the headcount is one too high | Wrong headcount; messages can be addressed to a ghost entry | The join form has no double-submit protection: `frontend/src/pages/IncidentPage.tsx` (button stays enabled, no "already joining" check) and `frontend/src/incidents/useSubmit.ts` (no in-flight guard, new submission ID per click) |
| D2 | Telemetry stops arriving, but every drone still says **live** and the old values look current | Decisions made on stale data | `frontend/src/telemetry/droneFreshness.ts`: age measured from the redraw, not the data |
| D3 | A flying drone stays where it took off on the map, while its panel shows it moving | Responders look in the wrong place | `frontend/src/components/CesiumMap.tsx` (`stickyPosition`): position only refreshed when the drone's status changes |
| D4 | The video freezes, but the label still says **live** | The "dropped stream still looks live" failure | `frontend/src/components/VideoTile.tsx`: progress judged from the player clock, which keeps running during a freeze |
| D5 | A marker someone adds appears for them, but not for anyone else until they reload | Shared picture silently splits | `backend/src/incidents/socket.ts` (`liveEventFor`): the live event goes only to the author |
| D6 | After reconnecting, the first thing posted while you were disconnected is missing (until you reload), in chat and history | Lost instructions with no sign anything is missing | `frontend/src/incidents/useIncidentLive.ts` (catch-up asks one event too late) and `incident.store.ts` (catch-up batch trusted as complete) |
| D7 | History says the incident lead added a marker that someone else added | The record can't be trusted afterwards | `backend/src/incidents/store.ts` (`addMarker`): event credited to the lead |

None of them crashes the page or shows an error. Each looks fine at a glance and shows itself only
through behaviour.

**Change from the approved proposal.** D6 was proposed as "items appear twice after a reconnect".
The product's reducer replaces messages and markers by ID, so a duplicate could only be produced
by a second, contrived change. D6 therefore injects the other half of the same failure class
named in the brief: an event is **lost** on reconnect.

## Switching

The switch is the `PRODUCT_DEFECTS` environment variable: a comma-separated list of IDs, empty by
default.
- **Backend:** reads it at startup.
- **Frontend:** the Vite dev server compiles it in when it starts (`vite.config.ts`, `define`).
- **Both:** it is passed through `docker-compose.yml`, and changing it recreates the containers.

**Turn defects on**, for example D2 and D5:

```powershell
$env:PRODUCT_DEFECTS='D2,D5'; docker compose up -d backend frontend
```

**Return to a known healthy state:**

```powershell
Remove-Item Env:PRODUCT_DEFECTS; docker compose up -d backend frontend
```

Then clear any environment faults and restart the simulator clean:

```powershell
Invoke-RestMethod -Method Delete http://localhost:4000/api/control/fault
Invoke-RestMethod -Method Post http://localhost:4000/api/control/sim -ContentType 'application/json' -Body '{"action":"reset"}'
Invoke-RestMethod -Method Post http://localhost:4000/api/control/sim -ContentType 'application/json' -Body '{"action":"start"}'
```

Check: `Invoke-RestMethod http://localhost:4000/api/health` reports ok, and
`npm run baseline` in `e2e/` is green.

**Records written while a defect was on stay in the saved history.** For example, D1 leaves
duplicate participants and D7 leaves wrongly credited markers in `incidents.jsonl`, in the
`incident-data` volume. Tests always create fresh incidents, so this doesn't affect them.
Deleting the volume (`docker compose down -v`) wipes all incident history, so only do it
deliberately.

**Limits:**
- The switch works with the dev stack used here (`docker-compose.override.yml`). The
  production-style frontend image (`-f docker-compose.yml` only) is built once, so it never has
  frontend defects.
- D4 changes the label of the starter cockpit's video tile too, but only where frozen-detection
  is enabled (the incident workspace).

## Keeping the harness blind

- **Nowhere visible:** the active set is not in any API response, health check, log line,
  `config.js`, page text or attribute. The IDs are neutral; the product never announces which
  defect is on.
- **Guard test:** `backend/tests/harness-blind.test.ts`, part of `npm test`. It fails if anything
  under `e2e/` mentions the switch, a defects module, this document or a defect ID. It also fails
  if the browser config carries the switch, or if any backend file other than `defects.ts` reads
  it.
- **Honest caveat:** in dev mode Vite serves source modules, so someone who downloads
  `/src/defects.ts` from the dev server could read the compiled list. The harness never does; the
  guard test enforces that.

## Unit checks

These tests show each defect is invisible when off and produces its symptom when on:
- `backend/tests/defects.test.ts`: D5 and D7.
- `frontend/src/defects.test.ts`: D1, D2, D3 and D6.
- D4 needs a real video stream, so it is checked in the browser.

## Detection check (2026-12-11)

Each defect was switched on by itself, and the browser test expected to notice it was run
unchanged. The operator picked which test to run; the harness itself never knew.

| Defect | Test run | Caught? | What the test reported |
|---|---|---|---|
| D1 | L3 multi-user join (triple click) | Yes | Expected "2 present", got "4 present" |
| D2 | L2 telemetry: updates stop arriving | Yes | Drones never left "live" while telemetry was dropped |
| D3 | L2 map: drone in flight | Yes | "drone-3 (in_flight) drawn 25.00 m from where the simulator has it" (limit 15 m) |
| D4 | L2 video: frozen stream | Yes | Label stayed "live" while frames had stopped |
| D5 | L3 collaboration | Yes | The other person's marker list stayed at 0, expected 1 |
| D6 | L3 recovery: network loss | Yes | After reconnecting, "Missed message one" was absent |
| D7 | L3 audit history | Yes | The marker event's actor differed from the expected author |

**With every defect off,** the full baseline passes.

**Harness fix made during this check (a strengthening):** D1 was first not caught. The join
test's "triple click" sent separate clicks about a second apart, which no impatient person
does. It now sends one real burst (`clickCount: 3`). D1 was also widened to remove the join
form's whole double-submit protection: removing only the innermost guard was not reachable
by a real user.

A full run of all tests with each defect on is the next step (Prompt 13).
