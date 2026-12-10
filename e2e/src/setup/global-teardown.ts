import { clearAllFaults } from '../support/api.js';

/** Runs once after all tests: leaves no environment fault active, whatever the tests did. */
export default async function globalTeardown(): Promise<void> {
  const cleared = await clearAllFaults().catch((e: Error) => {
    console.warn(`[e2e] could not clear faults after the run: ${e.message}`);
    return [];
  });
  if (cleared.length) console.log(`[e2e] cleared faults left active after the run: ${cleared.join(', ')}`);
}
