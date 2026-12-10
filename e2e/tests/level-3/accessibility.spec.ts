import { test, expect, expectNoUnexpectedProblems } from '../../src/support/fixtures.js';

/**
 * Level 3 · Usability and accessibility basics, without an extra dependency: every control a
 * person can use has an accessible name, the main task works from the keyboard alone, and
 * state is never shown by colour only. Not a full WCAG audit (no contrast or screen-reader run).
 */
test.describe('L3 · usability and accessibility', () => {
  test('every visible control has an accessible name, and states are written out, not colour only @B-18', async ({ crew }) => {
    const { get } = await crew('A11y names', ['Asha', 'Ben']);
    const { actor, view } = get('Asha');
    const page = actor.page;
    await expect(page.locator('html')).toHaveAttribute('lang', /\w+/);
    await expect(page).toHaveTitle(/\S/);

    const controls = page.locator('button:visible, input:visible, textarea:visible, select:visible, a[href]:visible');
    const count = await controls.count();
    expect(count).toBeGreaterThan(5);
    for (let i = 0; i < count; i++) {
      const c = controls.nth(i);
      const what = await c.evaluate((e) => `${e.tagName.toLowerCase()} ${e.getAttribute('data-testid') ?? e.className}`);
      await expect(c, `${what} has an accessible name`).toHaveAccessibleName(/\S/);
    }
    // Freshness and presence are text, so they don't depend on colour.
    for (const badge of await view.drones.rows.locator('.freshness').all()) await expect(badge).toHaveText(/\S/);
    for (const p of await view.visibleParticipants()) expect(p.presence).toMatch(/\S/);
    expectNoUnexpectedProblems(actor);
  });

  test('joining and sending a message work from the keyboard alone @B-02 @B-12', async ({ crew, cast }) => {
    const { incidentId, get } = await crew('Keyboard', ['Asha']);
    const ben = await cast.open('Ben');
    const { IncidentPage } = await import('../../src/pages/incident.js');
    const benView = new IncidentPage(ben, incidentId);
    await benView.open();
    const page = ben.page;

    const tabTo = async (testId: string, max = 80) => {
      for (let i = 0; i < max; i++) {
        if (await page.evaluate((id) => document.activeElement?.getAttribute('data-testid') === id, testId)) return;
        await page.keyboard.press('Tab');
      }
      throw new Error(`could not reach ${testId} with Tab in ${max} presses`);
    };

    ben.log('joins with the keyboard only');
    await tabTo('join-name');
    await page.keyboard.type('Ben');
    await page.keyboard.press('Enter');
    await benView.expectInWorkspace();

    ben.log('sends a message with the keyboard only');
    await tabTo('chat-input');
    await page.keyboard.type('Typed without a mouse');
    await page.keyboard.press('Enter');
    await expect(get('Asha').view.chat.byText('Typed without a mouse')).toHaveCount(1);
    expectNoUnexpectedProblems(ben);
  });
});
