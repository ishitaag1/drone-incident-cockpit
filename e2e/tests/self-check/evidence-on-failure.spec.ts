import { test, expect } from '../../src/support/fixtures.js';
import { LobbyPage } from '../../src/pages/lobby.js';

/**
 * Self-check of the harness, not of the product: this test FAILS ON PURPOSE so we can confirm
 * that a failure leaves evidence (per-person screenshot, evidence JSON with console and network
 * log, Playwright trace/video) and is reported as FAIL in the JSON and Markdown reports.
 * Runs only with `npm run self-check`; never part of the baseline.
 */
test('@self-check a failing assertion leaves evidence for every person', async ({ cast }) => {
  const asha = await cast.open('Asha');
  const ben = await cast.open('Ben');
  await new LobbyPage(asha).open();
  await new LobbyPage(ben).open();
  asha.log('expects a heading that does not exist (deliberate failure)');
  await expect(asha.page.getByRole('heading', { name: 'This heading does not exist' })).toBeVisible({ timeout: 2_000 });
});
