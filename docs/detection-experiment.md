# Bug-detection experiment (Prompt 13)

Does the browser test suite catch deliberately injected product defects without being told
which one is active, and does it stay quiet when none is?

## Method

The **same unchanged suite** (`npm run baseline` in `e2e/`: 41 tests across Levels 1–3) is run
four times. Only the human operator changes the product between runs:

| Run | Operator configuration | Why this defect |
|---|---|---|
| A | All defects OFF, environment normal | Healthy baseline: no false alarms allowed |
| B | **D2** ON: freshness never ages, so stale telemetry looks live | A silent data-trust failure that only shows when telemetry stops |
| C | **D5** ON: a new marker is not delivered live to other participants | A multi-user consistency failure, in the backend rather than the browser |
| D | All defects OFF again, after reset | Proves the reset returns a known healthy state |

`scripts/detection-experiment.ps1` performs each run:
1. Sets `PRODUCT_DEFECTS` for the containers only and recreates backend + frontend.
2. **Reset:** clears every environment fault (`DELETE /api/control/fault`), resets and restarts
   the simulator (`POST /api/control/sim` reset, then start), and waits until health reports
   ok / connected / video up and the frontend serves.
3. Removes `PRODUCT_DEFECTS` from its own shell, and refuses to continue if it is still set,
   before starting the test runner. The runner never inherits it.
4. Runs the suite. The harness also clears faults itself before the run (`e2e/reports/run.json`).
5. Copies the harness's reports to `experiments/runs/<Run>/` and writes `operator.json` (the
   configuration, times and health) **next to** them. The harness never reads that file.

At the end it switches every defect off and resets again. `scripts/summarize-experiment.mjs`
builds `experiments/results.md` from the saved reports.

## Keeping the bug state from the tests

- **No flags in the tests:** no test reads a defect ID, flag or configuration, and none has
  logic like "if defect X is on, expect failure". `backend/tests/harness-blind.test.ts` (in
  `npm test`) fails if anything under `e2e/` mentions the switch, a defect ID or the defect docs.
- **Not visible in the product:** the product never exposes the active set: not in an API,
  health check, `config.js`, page text or attribute.
- **Not in the runner's environment:** the operator script strips the variable from the
  runner's environment and checks that it is gone.
- **What the tests do instead:** they assert the provisional requirements (B-xx IDs) and
  report what they observe. Any symptom must come from the product's behaviour.

## Evidence per run

`experiments/runs/<Run>/`:
- `summary.md` and `results.json`: every test's result, with the requirement it traces to.
- `html/`: the Playwright report.
- `run.json`: the harness's own pre-run health check.
- `operator.json`: the operator's configuration and timestamps.
- `artifacts/<test>/`, for each failing test:
  - a screenshot per person;
  - a trace;
  - the error context, showing expected vs. actual;
  - a per-person evidence file with a timestamped action log, console errors and failed
    requests.

## Results (2026-12-10, UTC)

| Run | Operator configuration | Time (UTC) | Passed | Failed | Skipped | Detected symptom | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|
| A | All defects OFF, environment normal | 21:57–22:06 | 40 | **0** | 1 | None: healthy | `experiments/runs/A/` | No false alarms. The skipped test is the opt-in backend restart |
| B | **D2** ON | 22:06–22:15 | 39 | **1** | 1 | **Drones never leave "live"** after telemetry is dropped (`socket-drop 100`). The test expected every drone to leave "live" within 3.5 s; none did | `experiments/runs/B/artifacts/telemetry-…-B-09-B-17-level-2/` | **DETECTED.** Caught by exactly the freshness test, which traces to B-09/B-17 |
| C | **D5** ON | 22:15–22:26 | 33 | **7** | 1 | **Another person never sees a marker that was added.** Their marker list stays at 0 (expected 1), the marker isn't drawn on their map, and their history is missing it | `experiments/runs/C/artifacts/` (7 folders) | **DETECTED** by 7 independent tests in Levels 2 and 3. All 7 are the same symptom, so none is a false alarm |
| D | All defects OFF again, after reset | 22:26–22:35 | 40 | **0** | 1 | None: healthy | `experiments/runs/D/` | The reset returned a known healthy state |

**The seven tests that caught D5:**
- **Level 2:**
  - API/data consistency (Ben's marker list 0 vs. 1);
  - map markers ("drawn for others": 0 vs. 1).
- **Level 3:**
  - collaboration;
  - audit history (Ben's history lacks `marker.added`);
  - refresh/persistence;
  - late join;
  - socket-kick recovery.

The author always saw their own marker, which is the defect's realistic shape: "it works on my
screen".

**What each failing test left as evidence** (`experiments/runs/<Run>/artifacts/<test>/`):
- `error-context.md`: the failing step, the expected and actual values, and the page state;
- one screenshot per person (`test-failed-N.png`);
- a Playwright trace (kept on disk, not in git: `trace.zip`);
- per-person evidence in `results.json`: a timestamped action log, console errors and failed
  requests.

The full generated table, listing every failing test with its timestamp, is in
`experiments/results.md`.

**Coverage of the other defects:** D1, D3, D4, D6 and D7 were each switched on alone in an earlier
targeted check (`docs/bug-injection.md`). The unchanged test expected to catch each one did
catch it. They were not part of this four-run experiment.

## What it took to get a clean healthy baseline

The first attempts at run A had intermittent false alarms: a click on a chat button waited more
than 10 s and timed out. The evidence showed the page wasn't wrong, just unresponsive. The laptop
(7.7 GB RAM) had **0.5 GB free** while three or four test browsers each started a 3D map on top of
Docker, VS Code and other apps, so Windows was swapping.

**The fixes made no product check more lenient:**
- each multi-person test waits until every person's map is drawing drones before it acts, like a
  responder waiting for their screen to load;
- each extra person adds 30 s to a test's overall time limit;
- the operator closed other heavy apps.

After this, A and D were clean.

**Requirement for reproducing:** about 2 GB of free RAM while the suite runs.
