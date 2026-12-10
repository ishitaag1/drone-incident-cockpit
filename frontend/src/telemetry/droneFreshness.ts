import { config } from '../config';
import { defect } from '../defects';
import type { DeviceMeta } from '../store/telemetry.store';
import { ageOf, deviceSample, freshnessOf, type Freshness, type LinkState, type Sample } from './freshness';

/**
 * Attributes that are sent only when they change (state, not a stream). Their age says
 * "when it last changed", not "how current it is", so they never go stale on their own;
 * they follow the device's freshness instead.
 */
export const EVENT_ATTRIBUTES: ReadonlySet<string> = new Set(['video']);

const RANK: Record<Freshness, number> = { live: 0, delayed: 1, stale: 2, loading: 3, offline: 4 };

/** The less trustworthy of two states. */
export function worst(a: Freshness, b: Freshness): Freshness {
  return RANK[a] >= RANK[b] ? a : b;
}

export interface DroneFreshness {
  /** Freshness of the drone as a whole. */
  state: Freshness;
  /** The sample the whole-drone state is based on. */
  sample: Sample | null;
  /** Age of that sample (ms), or null before any data. */
  age: number | null;
  /** Freshness of one attribute: never better than the drone as a whole. */
  attr(attribute: string): Freshness;
}

export function droneFreshness(meta: DeviceMeta | undefined, now: number, link: LinkState): DroneFreshness {
  const cfg = config.freshness;
  const samples = Object.entries(meta ?? {})
    .filter(([attr]) => !EVENT_ATTRIBUTES.has(attr))
    .map(([, s]) => s);
  const found = deviceSample(samples);
  // Injected defect D2: age is measured from "now" (the redraw) instead of from the data,
  // so data that stopped arriving still looks current.
  const sample = found && defect('D2') ? { receivedAt: now, sourceAt: null } : found;
  const state = freshnessOf(sample, now, cfg, link);
  return {
    state,
    sample,
    age: sample ? ageOf(sample, now) : null,
    attr(attribute) {
      if (EVENT_ATTRIBUTES.has(attribute)) return meta?.[attribute] ? state : worst(state, 'loading');
      const own = meta?.[attribute];
      return worst(state, freshnessOf(own && defect('D2') ? { receivedAt: now, sourceAt: null } : own, now, cfg, link));
    },
  };
}

/** Whether a value in this state may be presented as current. */
export function isCurrent(f: Freshness): boolean {
  return f === 'live' || f === 'delayed';
}
