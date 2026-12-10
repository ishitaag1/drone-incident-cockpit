import { defineConfig, devices } from '@playwright/test';
import { env } from './src/support/env.js';

/**
 * Independent browser harness for the running product. See README.md.
 *
 * Projects are the brief's test levels; each runs on its own (`npm run test:l1`, …).
 * The `self-check` project contains one deliberately failing test that proves failure evidence
 * is captured; it only runs when asked for (`npm run self-check`).
 */
const browser = env.browserChannel === 'bundled' ? {} : { channel: env.browserChannel };

export default defineConfig({
  testDir: './tests',
  outputDir: './reports/artifacts',
  timeout: env.timeouts.test,
  expect: { timeout: env.timeouts.expect },
  fullyParallel: false,
  workers: env.workers,
  retries: 0, // a retry would hide intermittent product bugs; flakiness must show up as a failure
  forbidOnly: !!process.env.CI,
  globalSetup: './src/setup/global-setup.ts',
  globalTeardown: './src/setup/global-teardown.ts',
  reporter: [
    ['list'],
    ['json', { outputFile: 'reports/results.json' }],
    ['html', { outputFolder: 'reports/html', open: 'never' }],
    ['./src/reporters/markdown-reporter.ts', { outputFile: 'reports/summary.md' }],
  ],
  use: {
    ...devices['Desktop Chrome'],
    ...browser,
    headless: env.headless,
    baseURL: env.appUrl,
    viewport: { width: 1440, height: 900 },
    actionTimeout: env.timeouts.action,
    navigationTimeout: env.timeouts.navigation,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    video: 'off', // Playwright records video only for its built-in page, not for the contexts tests open; traces cover the steps
    // WebGL for the Cesium map. Default: the machine's GPU. E2E_SOFTWARE_GL=1 forces software
    // rendering (SwiftShader) for machines without one; it is much slower (the map's rendering
    // then competes with the page's own scripts).
    launchOptions: {
      args: [
        '--autoplay-policy=no-user-gesture-required',
        // Lets the memory check force a garbage collection before reading the heap.
        '--js-flags=--expose-gc',
        ...(process.env.E2E_SOFTWARE_GL === '1' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--ignore-gpu-blocklist']),
      ],
    },
  },
  projects: [
    { name: 'level-1', testDir: './tests/level-1' },
    { name: 'level-2', testDir: './tests/level-2' },
    { name: 'level-3', testDir: './tests/level-3' },
    { name: 'self-check', testDir: './tests/self-check' },
  ],
  // `npx playwright test` with no project runs the three levels, not the deliberate failure.
  ...(process.argv.some((a) => a.startsWith('--project')) ? {} : { grepInvert: /@self-check/ }),
});
