/**
 * How current a piece of drone data is. One pure function decides it everywhere
 * (drone list, detail panel, map labels), so the UI cannot disagree with itself.
 *
 * States (assumption A6, provisional until the requirements document's §8.1 is available):
 * - `loading`: nothing received yet
 * - `live`:    age ≤ liveMs
 * - `delayed`: liveMs < age ≤ staleMs   (arriving, but late or a few updates missed)
 * - `stale`:   age > staleMs            (too old to trust; shown as last known, never as live)
 * - `offline`: the source is known to be gone (socket disconnected, or simulator disconnected)
 *
 * Thresholds come from configuration (`config.freshness`), not from code constants.
 */
export type Freshness = 'loading' | 'live' | 'delayed' | 'stale' | 'offline';

export interface FreshnessConfig {
  liveMs: number;
  staleMs: number;
}

export interface Sample {
  /** Browser time the payload arrived. */
  receivedAt: number;
  /** Time the source says it produced the payload, if the payload carries one. */
  sourceAt: number | null;
}

export interface LinkState {
  socketConnected: boolean;
  simulatorConnected: boolean;
}

/** A source timestamp this far in the future is treated as a clock problem and ignored. */
const MAX_FUTURE_SKEW_MS = 2000;

/**
 * Age of a sample. Uses the older of "time since it arrived" and "time since the source
 * produced it": data that arrives steadily but late (socket-delay) still shows its real age.
 */
export function ageOf(sample: Sample, now: number): number {
  const sinceReceived = now - sample.receivedAt;
  if (sample.sourceAt === null) return Math.max(0, sinceReceived);
  const sinceSource = now - sample.sourceAt;
  if (sinceSource < -MAX_FUTURE_SKEW_MS) return Math.max(0, sinceReceived);
  return Math.max(0, sinceReceived, sinceSource);
}

export function freshnessOf(sample: Sample | null | undefined, now: number, cfg: FreshnessConfig, link: LinkState): Freshness {
  if (!link.socketConnected || !link.simulatorConnected) return sample ? 'offline' : 'loading';
  if (!sample) return 'loading';
  const age = ageOf(sample, now);
  if (age <= cfg.liveMs) return 'live';
  if (age <= cfg.staleMs) return 'delayed';
  return 'stale';
}

/**
 * The sample that best describes a whole device. Samples carrying a source timestamp are
 * preferred because only they reveal late delivery; among them the most recent one wins.
 * With no timestamped samples at all (FR-3.3: fields may change) it falls back to the most
 * recently received sample of any kind.
 */
export function deviceSample(samples: Array<Sample | undefined>): Sample | null {
  const present = samples.filter((s): s is Sample => !!s);
  const stamped = present.filter((s) => s.sourceAt !== null);
  const pool = stamped.length > 0 ? stamped : present;
  let best: Sample | null = null;
  let bestAt = -Infinity;
  for (const s of pool) {
    const at = Math.min(s.receivedAt, s.sourceAt ?? s.receivedAt);
    if (at > bestAt) {
      best = s;
      bestAt = at;
    }
  }
  return best;
}

export function formatAge(ms: number): string {
  if (ms < 1000) return 'just now';
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m}m ${s % 60}s ago` : `${Math.floor(m / 60)}h ${m % 60}m ago`;
}

export const FRESHNESS_LABEL: Record<Freshness, string> = {
  loading: 'waiting for data',
  live: 'live',
  delayed: 'delayed',
  stale: 'stale',
  offline: 'disconnected',
};
