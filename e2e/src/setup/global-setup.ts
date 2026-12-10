import { mkdirSync, writeFileSync } from 'node:fs';
import { api, clearAllFaults, type Health } from '../support/api.js';
import { env } from '../support/env.js';

/**
 * Runs once before all tests. Connects to the already running product (it does not start it:
 * see README, `docker compose up -d`), waits a bounded time until it is healthy, and puts the
 * environment in a known state by clearing any environment faults left over.
 *
 * It records what it saw in reports/run.json. It never records or reads which product bug
 * might be switched on: the tests must find out by observing the product.
 */
export default async function globalSetup(): Promise<void> {
  const started = Date.now();
  let health: Health | null = null;
  let lastError = '';
  while (Date.now() - started < env.timeouts.health) {
    try {
      health = await api.health();
      if (health.status === 'ok' && health.simulator === 'connected') break;
      lastError = `health: ${JSON.stringify(health)}`;
    } catch (e) {
      lastError = (e as Error).message;
    }
    health = null;
    await new Promise((r) => setTimeout(r, 1_000)); // poll interval while waiting for the stack, bounded above
  }
  if (!health) {
    throw new Error(
      `The product is not healthy at ${env.apiUrl} after ${env.timeouts.health} ms (${lastError}). ` +
        'Start it with `docker compose up -d` from the repository root, then run the tests again.',
    );
  }

  const app = await fetch(env.appUrl, { signal: AbortSignal.timeout(5_000) }).catch((e: Error) => e);
  if (app instanceof Error || !app.ok) {
    throw new Error(`The frontend did not answer at ${env.appUrl}: ${app instanceof Error ? app.message : app.status}`);
  }

  const clearedFaults = await clearAllFaults();

  mkdirSync('reports', { recursive: true });
  writeFileSync(
    'reports/run.json',
    JSON.stringify(
      {
        startedAt: new Date(started).toISOString(),
        appUrl: env.appUrl,
        apiUrl: env.apiUrl,
        browserChannel: env.browserChannel,
        health,
        clearedFaultsBeforeRun: clearedFaults,
        healthyAfterMs: Date.now() - started,
      },
      null,
      2,
    ),
  );
}
