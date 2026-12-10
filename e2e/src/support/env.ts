/**
 * Where the running product is and how long to wait for it. Everything comes from the
 * environment with defaults for the local Docker stack (`docker compose up`).
 *
 * Deliberately absent: anything about injected bugs. The harness never reads, receives or
 * reports which bug (if any) is switched on; it only observes the product.
 */
const num = (v: string | undefined, d: number) => (v && Number.isFinite(Number(v)) ? Number(v) : d);

export const env = {
  /** The product's frontend, as a user opens it. */
  appUrl: process.env.E2E_APP_URL ?? 'http://localhost:4010',
  /** The product's backend: health, the control panel API and the authoritative incident API. */
  apiUrl: process.env.E2E_API_URL ?? 'http://localhost:4000',
  /** Installed browser to drive (`chrome`, `msedge`), or `bundled` for Playwright's own Chromium. */
  browserChannel: process.env.E2E_BROWSER_CHANNEL ?? 'chrome',
  headless: process.env.E2E_HEADED !== '1',
  workers: num(process.env.E2E_WORKERS, 1),

  /** Bounded timeouts (ms). There are no fixed sleeps anywhere in the harness. */
  timeouts: {
    test: num(process.env.E2E_TEST_TIMEOUT_MS, 90_000),
    expect: num(process.env.E2E_EXPECT_TIMEOUT_MS, 10_000),
    action: 10_000,
    navigation: 20_000,
    /** How long global setup waits for the stack to become healthy. */
    health: num(process.env.E2E_HEALTH_TIMEOUT_MS, 60_000),
  },
} as const;
