import { test, expect, expectNoUnexpectedProblems } from '../../src/support/fixtures.js';
import { thresholds } from '../../src/support/thresholds.js';

/**
 * Level 3 · Performance and long-running use, within a realistic scope for a laptop running
 * the whole stack: message latency between two people, a burst of messages, and a session
 * left open for a while. Budgets are assumptions (no spec values): see thresholds.ts.
 */
test.describe('L3 · performance', () => {
  test('messages reach the other person quickly, and a burst arrives complete and in order @B-12', async ({ crew }, testInfo) => {
    const { get } = await crew('Latency', ['Asha', 'Ben']);
    const asha = get('Asha');
    const ben = get('Ben');

    // Ben's page timestamps each message the moment it appears (same machine, same clock).
    await ben.actor.page.evaluate(() => {
      const seenAt: Record<string, number> = {};
      (window as unknown as { __seenAt: Record<string, number> }).__seenAt = seenAt;
      new MutationObserver(() => {
        for (const el of document.querySelectorAll('[data-testid^="chat-msg-"] .chat-text')) {
          const t = el.textContent ?? '';
          if (!(t in seenAt)) seenAt[t] = Date.now();
        }
      }).observe(document.body, { subtree: true, childList: true, characterData: true });
    });

    // Delivery latency: from the moment Asha's browser sends the message to the server, to the
    // moment it appears on Ben's screen. The time from her click to the request leaving is
    // recorded separately (UI responsiveness), as evidence only.
    const latencies: number[] = [];
    const clickToRequest: number[] = [];
    await test.step('10 messages, one at a time', async () => {
      for (let i = 1; i <= 10; i++) {
        const text = `Latency probe ${i}`;
        const clickedAt = Date.now();
        let requestAt = 0;
        // The predicate runs as the request is issued: take the time there (same machine clock as both pages).
        const request = asha.actor.page.waitForRequest((r) => {
          const hit = r.method() === 'POST' && r.url().endsWith('/messages') && (r.postData() ?? '').includes(text);
          if (hit) requestAt = Date.now();
          return hit;
        });
        await asha.view.chat.send(text);
        await request;
        clickToRequest.push(requestAt - clickedAt);
        await expect(ben.view.chat.byText(text)).toHaveCount(1, { timeout: 10_000 });
        const seen = await ben.actor.page.evaluate((t) => (window as unknown as { __seenAt: Record<string, number> }).__seenAt[t], text);
        latencies.push(Math.max(0, seen - requestAt));
      }
      const sorted = [...latencies].sort((a, b) => a - b);
      const p95 = sorted[Math.ceil(sorted.length * 0.95) - 1];
      await testInfo.attach('latency-ms.json', { body: JSON.stringify({ deliveryMs: latencies, p95, median: sorted[5], clickToRequestMs: clickToRequest }), contentType: 'application/json' });
      expect(p95, `p95 latency ${p95} ms (budget ${thresholds.chatLatencyP95Ms} ms)`).toBeLessThanOrEqual(thresholds.chatLatencyP95Ms);
    });

    await test.step('a burst of 20 messages typed as fast as possible', async () => {
      const burst = Array.from({ length: 20 }, (_, i) => `Burst ${String(i + 1).padStart(2, '0')}`);
      for (const t of burst) {
        await asha.view.chat.input.fill(t);
        await asha.view.chat.input.press('Enter');
      }
      await expect.poll(async () => (await ben.view.chat.list()).filter((m) => m.text.startsWith('Burst')).length, { timeout: 15_000 }).toBe(20);
      const got = (await ben.view.chat.list()).map((m) => m.text).filter((t) => t.startsWith('Burst'));
      expect(got, 'all 20, once each, in the order typed').toEqual(burst);
    });
    expectNoUnexpectedProblems(asha.actor, ben.actor);
  });

  test('a session left open stays live and does not leak memory @B-09', async ({ crew }, testInfo) => {
    const seconds = Number(process.env.E2E_SOAK_SECONDS ?? 45);
    test.setTimeout((seconds + 90) * 1000);
    const { get } = await crew('Soak', ['Asha']);
    const { actor, view } = get('Asha');
    // Heap after a forced garbage collection (browser started with --expose-gc), so the number
    // reflects what is retained, not garbage waiting to be collected.
    const heap = () =>
      actor.page.evaluate(() => {
        (globalThis as unknown as { gc?: () => void }).gc?.();
        return (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0;
      });
    const samples: Array<{ t: number; heapMb: number; freshness: string[]; sync: string }> = [];
    // Warm-up: the map loads imagery and the video connects in the first seconds; measure growth after that.
    await expect(view.videoState).toHaveText('live', { timeout: 20_000 });
    await actor.page.waitForTimeout(10_000);
    const start = Date.now();
    const startHeap = await heap();

    // Sample every 5 s for the configured time. Each sample is a check, not a wait for state.
    while (Date.now() - start < seconds * 1000) {
      await actor.page.waitForTimeout(5_000);
      const f = Object.values(await view.drones.freshness());
      samples.push({ t: Math.round((Date.now() - start) / 1000), heapMb: (await heap()) / 1e6, freshness: f, sync: (await view.updates.textContent()) ?? '' });
      expect(f.every((s) => s === 'live'), `all drones live at ${samples.at(-1)!.t} s`).toBe(true);
      expect(samples.at(-1)!.sync).toBe('updates live');
    }
    await testInfo.attach('soak.json', { body: JSON.stringify({ seconds, startHeapMb: startHeap / 1e6, samples }, null, 2), contentType: 'application/json' });
    const growth = (await heap()) / 1e6 - startHeap / 1e6;
    expect(growth, `JS heap growth over ${seconds} s, MB`).toBeLessThan(50);
    expectNoUnexpectedProblems(actor);
  });
});
