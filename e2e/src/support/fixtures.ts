import { test as base, expect } from '@playwright/test';
import { api, clearAllFaults, type FaultRequest } from './api.js';
import { Cast, type Actor, type ActorOptions } from './actors.js';
import { LobbyPage } from '../pages/lobby.js';
import { IncidentPage } from '../pages/incident.js';

/**
 * Test fixtures. Setup and teardown live here so test bodies contain only user actions and
 * assertions:
 *
 * - `cast`:     opens people (isolated browser contexts); afterwards attaches their evidence
 *               (console, failed requests, timestamped log; screenshots on failure) and closes them.
 * - `cleanup`:  incidents a test created are ended afterwards (through the product's own API with
 *               the creator's token), so runs do not pile up active incidents in the lobby.
 * - `uniqueTitle`: incident titles unique per run and test, so tests never see each other's data.
 * - `faults`:   switch on starter-kit environment faults; every fault is cleared afterwards and
 *               the clearing is verified.
 * - `sim`:      fly drones through the control API; if a test moved any, the simulator is reset
 *               and restarted afterwards so the next test starts with every drone at its dock.
 * - `crew`:     the common setup "these people are in one incident", done through the UI.
 */
export interface Crew {
  incidentId: string;
  title: string;
  people: Array<{ actor: Actor; view: IncidentPage }>;
  /** The person with this name. */
  get(name: string): { actor: Actor; view: IncidentPage };
}

interface Fixtures {
  cast: Cast;
  cleanup: { endAfterTest: (incidentId: string, owner: Actor) => void };
  uniqueTitle: (label: string) => string;
  faults: { inject: (req: FaultRequest) => Promise<void>; clear: (kind: string) => Promise<void> };
  sim: { takeoff: (deviceId: string) => Promise<void> };
  crew: (label: string, names: string[], opts?: Record<string, ActorOptions>) => Promise<Crew>;
}

const RUN_ID = new Date().toISOString().replace(/[-:T]/g, '').slice(4, 14); // MMDDhhmmss

/** Mocked locations near the docks, one per person (assumption A4). */
const LOCATIONS = [
  { latitude: 18.5613, longitude: 73.6944 },
  { latitude: 18.5701, longitude: 73.7012 },
  { latitude: 18.5552, longitude: 73.6899 },
  { latitude: 18.5655, longitude: 73.7105 },
];

export const test = base.extend<Fixtures>({
  cast: async ({ browser, channel, headless, launchOptions }, use, testInfo) => {
    // Same browser settings as the main browser, for people opened with `ownBrowser`.
    const cast = new Cast(browser, { ...launchOptions, channel, headless });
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

  faults: async ({}, use, testInfo) => {
    const injected: string[] = [];
    await use({
      inject: async (req) => {
        injected.push(`${new Date().toISOString()} ${JSON.stringify(req)}`);
        await api.fault(req);
      },
      clear: async (kind) => {
        injected.push(`${new Date().toISOString()} cleared ${kind}`);
        await api.clearFault(kind);
      },
    });
    if (injected.length) {
      const cleared = await clearAllFaults();
      await testInfo.attach('faults.txt', { body: [...injected, `cleared afterwards: ${cleared.join(', ') || 'none left'}`].join('\n'), contentType: 'text/plain' });
    }
  },

  sim: async ({}, use, testInfo) => {
    const flown: string[] = [];
    await use({
      takeoff: async (deviceId) => {
        flown.push(deviceId);
        await api.command(deviceId, 'takeoff');
      },
    });
    if (flown.length) {
      // Reset puts every drone back at its dock; reset leaves the simulator stopped, so start it.
      await api.sim('reset');
      await api.sim('start');
      await testInfo.attach('sim.txt', { body: `took off: ${flown.join(', ')}; simulator reset and restarted afterwards`, contentType: 'text/plain' });
    }
  },

  crew: async ({ cast, cleanup, uniqueTitle }, use) => {
    await use(async (label, names, opts = {}) => {
      const title = uniqueTitle(label);
      const people: Crew['people'] = [];
      let incidentId = '';
      for (const [i, name] of names.entries()) {
        const actor = await cast.open(name, { location: LOCATIONS[i % LOCATIONS.length], ...opts[name] });
        if (i === 0) {
          const lobby = new LobbyPage(actor);
          await lobby.open();
          incidentId = await lobby.startIncident(title, name);
          cleanup.endAfterTest(incidentId, actor);
          const view = new IncidentPage(actor, incidentId);
          await view.expectInWorkspace();
          people.push({ actor, view });
        } else {
          const view = new IncidentPage(actor, incidentId);
          await view.open();
          await view.join(name);
          people.push({ actor, view });
        }
      }
      // Setup, not an assertion: like a responder who waits for their screen to settle, the test
      // starts once every person's map is drawing drones. On this laptop several browsers starting
      // 3D maps at once kept a page busy for over 10 s, so clicks made during start-up failed for
      // reasons no single user sees. How quickly a page becomes usable is measured separately
      // (performance tests).
      for (const p of people) {
        await p.view.map.ready();
        await expect
          .poll(async () => (await p.view.map.drones()).length, { message: `${p.actor.name}'s map is drawing drones`, timeout: 45_000 })
          .toBeGreaterThan(0);
      }
      return {
        incidentId,
        title,
        people,
        get(name: string) {
          const p = people.find((x) => x.actor.name === name);
          if (!p) throw new Error(`no person named ${name} in this crew`);
          return p;
        },
      };
    });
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
