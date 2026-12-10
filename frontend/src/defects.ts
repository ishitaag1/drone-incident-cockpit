/**
 * Deliberately injectable product defects, for testing the test system (assignment Part 2).
 *
 * Switched by the `PRODUCT_DEFECTS` environment variable of the frontend dev server
 * (comma-separated IDs, e.g. `D2,D4`), compiled in by vite.config.ts when the server starts.
 * Empty or unset means every defect is off. The active set is not put in `window.__config`,
 * the DOM or any request. See docs/bug-injection.md.
 *
 * Frontend-side defects: D1 (double join), D2 (freshness never ages), D3 (map position
 * frozen between status changes), D4 (frozen video still "live"), D6 (catch-up after a
 * reconnect drops an event). D5 and D7 live in the backend (backend/src/defects.ts).
 */
declare const __PRODUCT_DEFECTS__: string | undefined;

export const DEFECT_IDS = ['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7'] as const;
export type DefectId = (typeof DEFECT_IDS)[number];

export function parseDefects(raw: string | undefined): Set<DefectId> {
  const known = new Set<string>(DEFECT_IDS);
  return new Set(
    (raw ?? '')
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter((s): s is DefectId => known.has(s)),
  );
}

let active = parseDefects(typeof __PRODUCT_DEFECTS__ === 'string' ? __PRODUCT_DEFECTS__ : '');

export function defect(id: DefectId): boolean {
  return active.has(id);
}

/** Unit tests only. */
export function setDefectsForTest(ids: DefectId[]): void {
  active = new Set(ids);
}
