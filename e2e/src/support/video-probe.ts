import type { Page } from '@playwright/test';

/**
 * Independent evidence of whether the video a person sees is actually moving.
 *
 * The product's own "live / frozen" label is what is under test, so it cannot be the proof.
 * Over a short measurement window this probe records, in the page, straight from the
 * `<video>` element:
 *   - `framesPresented`: new frames the browser composited (`requestVideoFrameCallback`),
 *   - `pixelsChanged`:   whether the picture itself differs between the start and end of the
 *                        window (two downscaled grabs drawn to a canvas and compared).
 * A WebRTC `currentTime` is deliberately not used: it keeps advancing while a stream is frozen.
 *
 * The window is a measurement interval (how long to count frames), not a wait for state.
 */
export interface VideoSample {
  present: boolean;
  droneId: string | null;
  streamUrl: string | null;
  framesPresented: number;
  pixelsChanged: boolean;
  width: number;
  height: number;
  label: string;
}

export async function sampleVideo(page: Page, windowMs = 1_500): Promise<VideoSample> {
  return page.evaluate(async (ms) => {
    const label = document.querySelector('[data-testid="video-state"]')?.textContent?.trim() ?? '';
    const v = document.querySelector('[data-testid="video-player"]');
    if (!(v instanceof HTMLVideoElement)) {
      return { present: false, droneId: v?.getAttribute('data-drone-id') ?? null, streamUrl: null, framesPresented: 0, pixelsChanged: false, width: 0, height: 0, label };
    }
    const grab = () => {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 36;
      const g = c.getContext('2d', { willReadFrequently: true });
      if (!g || v.videoWidth === 0) return null;
      g.drawImage(v, 0, 0, c.width, c.height);
      return g.getImageData(0, 0, c.width, c.height).data;
    };
    type RVFC = HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number };
    const vv = v as RVFC;
    let frames = 0;
    let stop = false;
    const tick = () => {
      if (stop) return;
      frames++;
      vv.requestVideoFrameCallback?.(tick);
    };
    vv.requestVideoFrameCallback?.(tick);
    const before = grab();
    await new Promise((r) => setTimeout(r, ms));
    stop = true;
    const after = grab();
    let diff = 0;
    if (before && after) for (let i = 0; i < before.length; i += 4) diff += Math.abs(before[i] - after[i]) + Math.abs(before[i + 1] - after[i + 1]);
    return {
      present: true,
      droneId: v.getAttribute('data-drone-id'),
      streamUrl: v.getAttribute('data-stream-url'),
      framesPresented: frames,
      // Mean absolute change per sampled pixel > 1 (of 255): above encoder noise on a still picture.
      pixelsChanged: before !== null && after !== null && diff / (before.length / 4) > 1,
      width: v.videoWidth,
      height: v.videoHeight,
      label,
    };
  }, windowMs);
}
