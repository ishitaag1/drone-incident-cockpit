/**
 * Deliberately injectable product defects, for testing the test system (assignment Part 2).
 *
 * Switched by the `PRODUCT_DEFECTS` environment variable (comma-separated IDs, e.g. `D5,D7`),
 * read once at startup. Empty or unset means every defect is off and the product behaves
 * normally. The active set is never exposed: no API response, health check, log line or page
 * reveals it. See docs/bug-injection.md for what each defect does and how to reset.
 *
 * Backend-side defects: D5 (marker not delivered live to others), D7 (marker history
 * credited to the lead). The others live in the frontend (frontend/src/defects.ts).
 */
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

let active = parseDefects(process.env.PRODUCT_DEFECTS);

export function defect(id: DefectId): boolean {
  return active.has(id);
}

/** Unit tests only. */
export function setDefectsForTest(ids: DefectId[]): void {
  active = new Set(ids);
}
