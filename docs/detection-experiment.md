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

## Results

See the end of this document, generated from the runs.
