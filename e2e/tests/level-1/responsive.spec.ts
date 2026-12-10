import type { Locator, Page } from '@playwright/test';
import { test, expect, expectNoUnexpectedProblems } from '../../src/support/fixtures.js';

/**
 * Level 1 · Responsive layout at the agreed sizes (assumption A7: desktop and tablet are
 * supported; phones are not, so no phone size is asserted here).
 *
 * "Usable" is checked as: nothing scrolls sideways, every key panel can be reached and is fully
 * inside the window width, and primary controls are not covered by something else.
 */
const SIZES = [
  { name: 'desktop 1440×900', width: 1440, height: 900, columns: 3 },
  { name: 'laptop 1280×800', width: 1280, height: 800, columns: 3 },
  { name: 'tablet landscape 1024×768', width: 1024, height: 768, columns: 1 },
  { name: 'tablet portrait 768×1024', width: 768, height: 1024, columns: 1 },
];

const PANELS = ['participant-list', 'incident-drone-list', 'incident-map', 'drone-detail', 'chat-panel', 'marker-panel', 'timeline-panel'];

async function expectInsideWidth(page: Page, el: Locator, name: string) {
  await el.scrollIntoViewIfNeeded();
  await expect(el, `${name} visible`).toBeVisible();
  const box = await el.boundingBox();
  const width = page.viewportSize()!.width;
  expect(box, `${name} has a box`).not.toBeNull();
  expect(box!.x, `${name} starts inside the window`).toBeGreaterThanOrEqual(-1);
  expect(box!.x + box!.width, `${name} ends inside the window`).toBeLessThanOrEqual(width + 1);
}

/** The element at the centre of a control is the control itself (or inside it): nothing covers it. */
async function expectNotCovered(el: Locator, name: string) {
  await el.scrollIntoViewIfNeeded();
  const covered = await el.evaluate((node) => {
    const r = node.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !(top && (top === node || node.contains(top)));
  });
  expect(covered, `${name} is covered by another element`).toBe(false);
}

for (const size of SIZES) {
  test(`the incident workspace is usable at ${size.name} @B-18`, async ({ crew }) => {
    const { people } = await crew(`Layout ${size.width}`, ['Asha'], { Asha: { viewport: { width: size.width, height: size.height } } });
    const { actor, view } = people[0];
    const page = actor.page;

    await test.step('no sideways scrolling', async () => {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, 'horizontal overflow in px').toBeLessThanOrEqual(1);
    });

    await test.step('every key panel is reachable and inside the window', async () => {
      for (const id of PANELS) await expectInsideWidth(page, page.getByTestId(id), id);
    });

    await test.step(`layout: ${size.columns === 3 ? 'three columns side by side' : 'one stacked column'}`, async () => {
      const x = async (id: string) => (await page.getByTestId(id).boundingBox())!.x;
      const [people_, map, drones] = [await x('participant-list'), await x('incident-map'), await x('incident-drone-list')];
      if (size.columns === 3) {
        expect(people_).toBeLessThan(map);
        expect(map).toBeLessThan(drones);
      } else {
        // Stacked: panels share the same left edge (within padding).
        expect(Math.abs(people_ - drones)).toBeLessThanOrEqual(24);
      }
    });

    await test.step('primary controls are not covered', async () => {
      await expectNotCovered(page.getByTestId('chat-input'), 'chat input');
      await expectNotCovered(page.getByTestId('marker-place'), 'Mark a spot');
      await expectNotCovered(page.getByTestId('incident-leave'), 'Leave');
      await expectNotCovered(view.drones.rows.first(), 'first drone row');
    });

    expectNoUnexpectedProblems(actor);
  });
}
