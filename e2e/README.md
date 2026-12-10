# E2E harness: testing the running product as its users

An independent [Playwright](https://playwright.dev) harness that drives the **running** product
in a real browser: it clicks, types and waits for what a person would see, uses several isolated
browser contexts as several people, and checks what they see against the server's own records.

It is a standalone package (its own `package.json` and lockfile, **not** an npm workspace), so it
cannot import product code: everything it knows comes from the browser and the public HTTP API.

## Running it

1. Start the product from the repository root and wait until it is healthy:

   ```powershell
   docker compose up -d
   ```

2. Install the harness (once). It drives the Chrome already installed on the machine, so no
   browser download is needed:

   ```powershell
   cd e2e
   npm ci
   ```

3. Run:

   | Command | What |
   |---|---|
   | `npm run baseline` | All three levels: the healthy baseline. Must pass on an unmodified product |
   | `npm run test:l1` / `test:l2` / `test:l3` | One level on its own |
   | `npx playwright test tests/level-3/multi-user-join.spec.ts` | One file on its own |
   | `npm run self-check` | One test that **fails on purpose**, to prove failures leave evidence. Not part of the baseline |
   | `npm run report` | Open the HTML report |
   | `npm run typecheck` | Type-check the harness |

Settings (environment variables, all optional):

| Variable | Default | Meaning |
|---|---|---|
| `E2E_APP_URL` | `http://localhost:4010` | The product's frontend |
| `E2E_API_URL` | `http://localhost:4000` | The product's backend |
| `E2E_BROWSER_CHANNEL` | `chrome` | `chrome`, `msedge`, or `bundled` (then run `npx playwright install chromium` once) |
| `E2E_HEADED` | unset | `1` shows the browser windows |
| `E2E_SOFTWARE_GL` | unset | `1` forces software WebGL for machines without a GPU (much slower) |
| `E2E_WORKERS` | `1` | Parallel workers. Tests are independent, but fault tests (later) change shared state, so 1 is the safe default |
| `E2E_HEALTH_TIMEOUT_MS` | `60000` | How long setup waits for the product to become healthy |

## Results

Every run writes to `e2e/reports/` (ignored by git):

| File | For |
|---|---|
| `results.json` | Machine-readable: every test, step, timing, error and attachment (Playwright JSON) |
| `summary.md` | Readable summary: totals per level, one line per test, where the evidence is |
| `html/` | Playwright HTML report with traces (`npm run report`) |
| `run.json` | What setup saw: URLs, browser, health at start, faults it cleared |
| `artifacts/` | Per failed test: a screenshot of each person's page, Playwright trace, error context |

Each test also attaches, for **every** person, `<Name>-evidence.json`: a timestamped log of what
they did, browser console errors and warnings, page errors, failed requests (status ≥ 400 or
network failure), and the list of **unexpected** problems. On failure it also attaches
`<Name>-on-failure.png`.

## How it is organised

```
e2e/
  playwright.config.ts      projects = test levels; reporters; bounded timeouts; no retries
  src/setup/                global setup (wait for health, clear faults, run.json) and teardown
  src/support/env.ts        URLs, browser, timeouts (from the environment)
  src/support/api.ts        authoritative reads from the backend's public HTTP API
  src/support/actors.ts     one person = one isolated browser context + their evidence
  src/support/fixtures.ts   `cast` (people), `cleanup` (end incidents a test created), `uniqueTitle`
  src/pages/                page objects: lobby, incident page
  src/reporters/            Markdown summary reporter
  tests/level-1/            Visual / responsive / functional UI / end-to-end, one user
  tests/level-2/            API and data / map / video / telemetry (planned, see its README)
  tests/level-3/            Real-time and multi-user / state and persistence / recovery / security / audit
  tests/self-check/         the deliberate failure
```

## Rules the harness follows

- **Black box.** No product code is imported. Selectors use the product's `data-testid` hooks and
  visible text; assertions are about what a person sees (names, states, counts), plus the server's
  answer where an authoritative check matters. No pixel comparisons.
- **The harness never knows which injected bug is active.** Nothing in it reads, receives or prints
  a bug flag; it can only notice a bug by its effects. Setup records health, URLs and cleared
  faults, nothing about the product's configuration.
- **Isolated data.** Every test creates its own incident with a title unique to the run and test,
  and ends it afterwards through the product's own API. Tests do not depend on each other or on order.
- **Setup and teardown are separate from assertions.** Fixtures and global setup prepare and clean
  up; only test bodies assert.
- **Deterministic, bounded waits.** Tests wait for a meaningful state (the workspace is shown, the
  count reads "2 present") with a bounded timeout. There are no fixed sleeps. Navigations wait for
  the document, then for that state, not for every map tile. The only polling loop is setup waiting
  for the stack to become healthy, bounded by `E2E_HEALTH_TIMEOUT_MS`.
- **No retries.** A retry would hide an intermittent product bug; flakiness must show up as a failure.
- **Known environment noise is listed, not ignored silently.** `src/support/actors.ts` lists what is
  tolerated (Cesium ion 401 without a token, font/tile CDNs, headless GPU notices), each with a reason.
  Everything else in the console or network counts as an unexpected problem and fails the test.

## Coverage

41 tests: Level 1 (14), Level 2 (10) and Level 3 (17, one of them opt-in). The full matrix, with
status (implemented / partial / not covered / blocked), source of truth, blind spots and findings,
is in [`docs/test-coverage-matrix.md`](../docs/test-coverage-matrix.md).

Every timing and distance limit is an approved assumption (the requirements document is missing).
They live in `src/support/thresholds.ts`, each overridable from the environment:
- a change reaches others within 3 s;
- freshness: live ≤ 2 s, stale > 5 s; video frozen after 3 s;
- map tolerance: 15 m for a moving drone, 0.5 m for a still one.

Extra settings for some tests:

| Variable | Meaning |
|---|---|
| `E2E_ALLOW_RESTART=1` | Run the backend-restart persistence test (restarts the backend container) |
| `E2E_SOAK_SECONDS` | Length of the long-running session check (default 45) |

Test-side tools worth knowing:
- `src/support/telemetry-tap.ts`: sits on a person's live socket at the browser's network
  boundary. It can inject, hold back or cut frames, for out-of-order, changed-field and
  network-loss tests.
- `src/support/video-probe.ts`: independent proof that video moves (frames presented and
  pixels changing).
- `src/support/geo.ts`: distances for map checks.
