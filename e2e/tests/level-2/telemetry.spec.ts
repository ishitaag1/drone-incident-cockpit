import type { Page } from '@playwright/test';
import { test, expect, expectNoUnexpectedProblems } from '../../src/support/fixtures.js';
import { api } from '../../src/support/api.js';
import { metersBetween } from '../../src/support/geo.js';
import { thresholds } from '../../src/support/thresholds.js';
import { telemetryTopic } from '../../src/support/telemetry-tap.js';

/**
 * Level 2 · Telemetry: right drone, right values, right age.
 *
 * Truth for values is the simulator's state; truth for timing is the fault the test injected.
 * Out-of-order, missing and changed payloads are produced at the browser's network boundary
 * with a TelemetryTap (see telemetry-tap.ts), because no starter-kit fault reorders or
 * reshapes messages.
 */

/** Record every text a field shows from now on (catches values that flash up between polls). */
async function watchField(page: Page, testId: string): Promise<() => Promise<string[]>> {
  const key = `__watch_${testId.replace(/\W/g, '_')}`;
  await page.evaluate(
    ([sel, k]) => {
      const seen: string[] = [];
      (window as unknown as Record<string, string[]>)[k] = seen;
      const el = document.querySelector(`[data-testid="${sel}"]`);
      if (!el) throw new Error(`no ${sel}`);
      seen.push(el.textContent ?? '');
      new MutationObserver(() => seen.push(el.textContent ?? '')).observe(el, { subtree: true, childList: true, characterData: true });
    },
    [testId, key] as const,
  );
  return () => page.evaluate((k) => (window as unknown as Record<string, string[]>)[k], key);
}

test.describe('L2 · telemetry', () => {
  test('each drone’s panel shows that drone’s own values @B-08', async ({ crew }) => {
    const { people } = await crew('Telemetry association', ['Asha']);
    const { actor, view } = people[0];
    const truth = await api.simState();
    for (const [id, d] of Object.entries(truth.drones)) {
      await view.drones.select(id);
      await expect(actor.page.getByTestId('drone-detail-name')).toContainText(id);
      await expect(view.drones.field('latitude')).toHaveAttribute('data-freshness', 'live');
      const now = (await api.simState()).drones[id];
      const lat = await view.drones.number('latitude');
      const lon = await view.drones.number('longitude');
      expect(lat, `${id} latitude`).not.toBeNull();
      const off = metersBetween({ latitude: lat!, longitude: lon! }, now);
      // Shown with 6 decimals (≈0.1 m); drones are at their docks, so values are steady.
      expect(off, `${id} shows a position ${off.toFixed(2)} m from its own`).toBeLessThan(0.5);
      expect(await view.drones.number('battery'), `${id} battery`).toBe(Math.round(now.battery));
      await expect(view.drones.field('flight-status')).toHaveText(now.status);
      expect(d.id).toBe(id);
    }
    expectNoUnexpectedProblems(actor);
  });

  test('when updates stop arriving, drones go delayed then stale, values marked last known, then recover @B-09 @B-17', async ({ crew, faults }) => {
    const { people } = await crew('Telemetry stale', ['Asha']);
    const { actor, view } = people[0];
    await view.drones.select('drone-1');
    await expect.poll(() => view.drones.freshness().then((f) => Object.values(f))).toEqual(['live', 'live', 'live', 'live']);

    await faults.inject({ kind: 'socket-drop', value: 100 });
    const injectedAt = Date.now();

    await test.step(`every drone leaves "live" after ~${thresholds.liveMs / 1000} s`, async () => {
      await expect
        .poll(() => view.drones.freshness().then((f) => Object.values(f).every((s) => s !== 'live')), { timeout: thresholds.liveMs + thresholds.reactionMs })
        .toBe(true);
    });

    await test.step(`every drone is "stale" after ~${thresholds.staleMs / 1000} s, and values say "last known"`, async () => {
      await expect
        .poll(() => view.drones.freshness().then((f) => Object.values(f).every((s) => s === 'stale')), { timeout: thresholds.staleMs + thresholds.reactionMs - (Date.now() - injectedAt) })
        .toBe(true);
      await expect(view.drones.field('latitude')).toHaveAttribute('data-freshness', 'stale');
      await expect(view.drones.field('latitude')).toContainText('last known');
      await expect(actor.page.getByTestId('drone-detail-freshness')).toHaveText('stale');
    });

    await test.step('updates resume: every drone is live again', async () => {
      await faults.clear('socket-drop');
      await expect.poll(() => view.drones.freshness().then((f) => Object.values(f).every((s) => s === 'live')), { timeout: 10_000 }).toBe(true);
      await expect(view.drones.field('latitude')).not.toContainText('last known');
    });
    expectNoUnexpectedProblems(actor);
  });

  test('when the simulator goes offline, drones show disconnected with a warning, then recover @B-09', async ({ crew, faults }) => {
    const { people } = await crew('Telemetry offline', ['Asha']);
    const { actor, view } = people[0];
    await faults.inject({ kind: 'sim-offline', seconds: 30 });
    await expect(view.drones.linkWarning).toBeVisible({ timeout: 10_000 });
    await expect.poll(() => view.drones.freshness().then((f) => Object.values(f).every((s) => s === 'offline')), { timeout: 10_000 }).toBe(true);
    await expect(view.drones.rows.first().locator('.freshness')).toHaveText('disconnected');

    await faults.clear('sim-offline');
    await expect(view.drones.linkWarning).toHaveCount(0, { timeout: 15_000 });
    await expect.poll(() => view.drones.freshness().then((f) => Object.values(f).every((s) => s === 'live')), { timeout: 15_000 }).toBe(true);
    expectNoUnexpectedProblems(actor);
  });

  test('an older update arriving late never replaces a newer one @B-09', async ({ crew }) => {
    const { people } = await crew('Out of order', ['Asha'], { Asha: { tap: true } });
    const { actor, view } = people[0];
    const tap = actor.tap!;
    await tap.ready();
    await view.drones.select('drone-1');
    const topic = telemetryTopic('drone-1', 'global_position');
    type GP = { position: { latitude: number; longitude: number }; timestamp: number };
    await tap.nextFrame(topic);
    // Hold real position updates for drone-1, so only the frames below reach the page, in a
    // known order. (Without this, a real update can land between steps and make results
    // depend on timing.)
    const release = tap.hold(topic);
    const real = tap.latest(topic)!.payload as GP; // the newest the page has seen
    const at = (lat: number, ts: number): GP => ({ ...real, position: { ...real.position, latitude: lat }, timestamp: ts });
    const shown = (lat: number) => lat.toFixed(6);
    const seen = await watchField(actor.page, 'drone-field-latitude');

    await test.step('control: a NEWER update does reach the screen (so injection works)', async () => {
      const newer = real.position.latitude + 0.01; // ≈1.1 km north: unmistakable
      tap.inject(topic, at(newer, real.timestamp + 1));
      await expect(view.drones.field('latitude')).toContainText(shown(newer));
      tap.inject(topic, at(real.position.latitude, real.timestamp + 2));
      await expect(view.drones.field('latitude')).toContainText(shown(real.position.latitude));
    });

    await test.step('an OLDER update delivered late is ignored by the panel and the map', async () => {
      const before = (await seen()).length;
      const older = real.position.latitude + 0.02;
      tap.inject(topic, at(older, real.timestamp - 10_000));
      // A newer sentinel right after it: once the sentinel shows, the older frame has been handled.
      const sentinel = real.position.latitude + 0.000002; // 0.2 m: visible in 6 decimals
      tap.inject(topic, at(sentinel, real.timestamp + 3));
      await expect(view.drones.field('latitude')).toContainText(shown(sentinel));
      const texts = (await seen()).slice(before);
      expect(texts.filter((t) => t.includes(shown(older))), 'the late, older value was shown').toEqual([]);
      const drawn = (await view.map.drones()).find((d) => d.id === 'drone-1')!;
      const off = metersBetween(drawn, { latitude: sentinel, longitude: real.position.longitude });
      expect(off, 'map draws drone-1 at the newest position, m').toBeLessThan(thresholds.mapStationaryToleranceM);
    });
    release();
    expectNoUnexpectedProblems(actor);
  });

  test('missing, renamed and extra telemetry fields are shown honestly and break nothing @B-23', async ({ crew }) => {
    const { people } = await crew('Changed fields', ['Asha'], { Asha: { tap: true } });
    const { actor, view } = people[0];
    const tap = actor.tap!;
    await tap.ready();
    await view.drones.select('drone-1');
    const page = actor.page;

    await test.step('battery payload with "percent" renamed and a new field: battery shows unavailable, new fields are listed', async () => {
      const topic = telemetryTopic('drone-1', 'battery');
      const real = (await tap.nextFrame(topic)).payload as Record<string, unknown>;
      const release = tap.hold(topic); // keep real battery updates from overwriting the changed one
      const { percent, ...rest } = real;
      tap.inject(topic, { ...rest, charge_percent: percent, cell_count: 6 });
      await expect(view.drones.field('battery')).toHaveText('unavailable');
      await page.getByTestId('drone-all-fields').locator('summary').click();
      const group = page.locator('[data-testid="drone-all-fields"] [data-attribute="battery"]');
      await expect(group).toContainText('charge_percent');
      await expect(group).toContainText('cell_count');
      await expect(view.drones.rows.first()).not.toContainText(/NaN|undefined/);
      release();
      await expect(view.drones.field('battery')).toHaveText(/^\d+ %/, { timeout: 10_000 });
    });

    await test.step('position payload missing latitude: shown as unavailable, map keeps the last known spot', async () => {
      const topic = telemetryTopic('drone-1', 'global_position');
      const real = (await tap.nextFrame(topic)).payload as { position: Record<string, unknown>; timestamp: number };
      const release = tap.hold(topic);
      const { latitude: _drop, ...position } = real.position;
      tap.inject(topic, { ...real, position: { ...position, accuracy_m: 0.8 }, rtk: { fix: 'float' }, timestamp: real.timestamp + 1 });
      await expect(view.drones.field('latitude')).toHaveText('unavailable');
      await expect(view.drones.field('longitude')).toContainText(Number(real.position.longitude).toFixed(6));
      const drawn = (await view.map.drones()).find((d) => d.id === 'drone-1')!;
      expect(Number.isFinite(drawn.latitude) && Number.isFinite(drawn.longitude), 'map position is still a real coordinate').toBe(true);
      expect(metersBetween(drawn, { latitude: Number(real.position.latitude), longitude: Number(real.position.longitude) })).toBeLessThan(1);
      release();
      await expect(view.drones.field('latitude')).toContainText(Number(real.position.latitude).toFixed(6), { timeout: 10_000 });
    });

    expect(actor.evidence.pageErrors, 'no script errors from the changed payloads').toEqual([]);
    expectNoUnexpectedProblems(actor);
  });
});
