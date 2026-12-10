import { test, expect, expectNoUnexpectedProblems } from '../../src/support/fixtures.js';
import { sampleVideo, type VideoSample } from '../../src/support/video-probe.js';
import { thresholds } from '../../src/support/thresholds.js';
import type { Page } from '@playwright/test';

/**
 * Level 2 · Video and media freshness. The product's "live" label is what is under test, so
 * the proof that video is (or is not) moving comes from the browser itself: frames presented
 * and pixels changing over a measurement window (video-probe.ts).
 */
const moving = (v: VideoSample) => v.framesPresented > 5 && v.pixelsChanged;
const still = (v: VideoSample) => v.framesPresented === 0 || !v.pixelsChanged;

async function waitForVideo(page: Page, droneId: string, want: (v: VideoSample) => boolean, timeout: number, what: string): Promise<VideoSample> {
  let last: VideoSample | null = null;
  await expect
    .poll(async () => {
      last = await sampleVideo(page, 1_000);
      return last.droneId === droneId && want(last);
    }, { message: what, timeout, intervals: [0] })
    .toBe(true);
  return last!;
}

test.describe('L2 · video', () => {
  test('selecting a drone switches the actual stream, not just the label @B-08', async ({ crew }, testInfo) => {
    const { people } = await crew('Video switch', ['Asha']);
    const { actor, view } = people[0];
    const seen: VideoSample[] = [];
    for (const id of ['drone-1', 'drone-3']) {
      await view.drones.select(id);
      const v = await waitForVideo(actor.page, id, moving, 20_000, `${id}'s video plays`);
      seen.push(v);
      expect(v.streamUrl, 'the stream requested is this drone’s').toContain(id);
      await expect(view.videoState).toHaveText('live');
    }
    expect(seen[0].streamUrl).not.toBe(seen[1].streamUrl);
    await testInfo.attach('video-samples.json', { body: JSON.stringify(seen, null, 2), contentType: 'application/json' });
    expectNoUnexpectedProblems(actor);
  });

  test('a frozen stream is reported as frozen, not live, and recovers @B-09 @B-17', async ({ crew, faults }, testInfo) => {
    const { people } = await crew('Video freeze', ['Asha']);
    const { actor, view } = people[0];
    const timeline: string[] = [];
    const mark = (s: string) => timeline.push(`${new Date().toISOString()} ${s}`);

    await view.drones.select('drone-2');
    await waitForVideo(actor.page, 'drone-2', moving, 20_000, 'drone-2 video plays before the fault');
    await expect(view.videoState).toHaveText('live');

    await faults.inject({ kind: 'video-freeze', deviceId: 'drone-2', seconds: 20 });
    mark('video-freeze injected for drone-2 (20 s)');

    await test.step('frames really stop (independent probe)', async () => {
      await waitForVideo(actor.page, 'drone-2', still, 10_000, 'drone-2 frames stop');
      mark('probe: frames stopped');
    });

    await test.step(`the label leaves "live" within ${(thresholds.videoStaleMs + thresholds.reactionMs) / 1000} s of the frames stopping`, async () => {
      await expect(view.videoState).not.toHaveText('live', { timeout: thresholds.videoStaleMs + thresholds.reactionMs });
      mark(`label: ${await view.videoState.textContent()}`);
      // The fault lasts 20 s, so the stream is still frozen here: label and probe must agree.
      const v = await sampleVideo(actor.page, 1_000);
      expect(still(v), 'probe still sees no movement').toBe(true);
      expect(v.label, 'label while the probe sees no movement').not.toBe('live');
    });

    await test.step('after the fault ends, video moves again and the label returns to live', async () => {
      await faults.clear('video-freeze');
      await waitForVideo(actor.page, 'drone-2', moving, 40_000, 'drone-2 video moves again');
      mark('probe: frames moving again');
      await expect(view.videoState).toHaveText('live', { timeout: thresholds.videoStaleMs + thresholds.reactionMs });
      mark('label: live');
    });

    await testInfo.attach('video-freeze-timeline.txt', { body: timeline.join('\n'), contentType: 'text/plain' });
    expectNoUnexpectedProblems(actor);
  });
});
