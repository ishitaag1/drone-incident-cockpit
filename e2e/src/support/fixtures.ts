import { test as base, expect } from '@playwright/test';
import { api } from './api.js';
import { Cast, type Actor } from './actors.js';

/**
 * Test fixtures. Setup and teardown live here so test bodies contain only user actions and
 * assertions:
 *
 * - `cast`:     opens people (isolated browser contexts); afterwards attaches their evidence
 *               (console, failed requests, timestamped log; screenshots on failure) and closes them.
 * - `cleanup`:  incidents a test created are ended afterwards (through the product's own API with
 *               the creator's token), so runs do not pile up active incidents in the lobby.
 * - `uniqueTitle`: incident titles unique per run and test, so tests never see each other's data.
 */
interface Fixtures {
  cast: Cast;
  cleanup: { endAfterTest: (incidentId: string, owner: Actor) => void };
  uniqueTitle: (label: string) => string;
}

const RUN_ID = new Date().toISOString().replace(/[-:T]/g, '').slice(4, 14); // MMDDhhmmss

export const test = base.extend<Fixtures>({
  cast: async ({ browser }, use, testInfo) => {
    const cast = new Cast(browser);
    await use(cast);
    await cast.attachEvidence(testInfo);
    await cast.closeAll();
  },

  cleanup: async ({}, use, testInfo) => {
    const owned: Array<{ incidentId: string; owner: Actor }> = [];
    await use({ endAfterTest: (incidentId, owner) => owned.push({ incidentId, owner }) });
    const notes: string[] = [];
    for (const { incidentId, owner } of owned) {
      try {
        const session = owner.page.isClosed() ? null : await owner.tokenFor(incidentId);
        if (!session) {
          notes.push(`${incidentId}: no session to end it with`);
          continue;
        }
        const snap = await api.snapshot(incidentId, session.token);
        if (snap.incident.status === 'active') await api.end(incidentId, session.token);
        notes.push(`${incidentId}: ended`);
      } catch (e) {
        notes.push(`${incidentId}: cleanup failed: ${(e as Error).message}`);
      }
    }
    if (notes.length) await testInfo.attach('cleanup.txt', { body: notes.join('\n'), contentType: 'text/plain' });
  },

  uniqueTitle: async ({}, use, testInfo) => {
    let n = 0;
    await use((label) => `E2E ${RUN_ID}-${testInfo.workerIndex}-${++n} ${label}`.slice(0, 120));
  },
});

export { expect };

/**
 * Assert that no person saw unexpected console errors, page errors or failed requests.
 * Known environment noise is listed (with reasons) in actors.ts.
 */
export function expectNoUnexpectedProblems(...actors: Actor[]): void {
  for (const a of actors) {
    expect(a.unexpectedProblems(), `unexpected browser problems for ${a.name}`).toEqual([]);
  }
}
