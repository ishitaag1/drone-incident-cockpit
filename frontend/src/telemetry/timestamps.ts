/**
 * Finds the time a payload was produced at its source, without assuming a schema (FR-3.3).
 *
 * Any top-level field whose name ends in `timestamp` or `time` and holds a plausible epoch
 * millisecond value counts; the latest one wins. Today that matches
 * `global_position.timestamp` and the heartbeat's `system_time` /
 * `device_heartbeat_timestamp`. A payload without such a field returns null and callers
 * fall back to the time it was received.
 */
const NAME = /(^|_)(timestamp|time)$/i;
/** 2001-09-09 .. 2286-11-20 in epoch ms: rules out seconds, durations and counters. */
const MIN_EPOCH_MS = 1e12;
const MAX_EPOCH_MS = 1e13;

export function sourceTimestampOf(payload: unknown): number | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  let best: number | null = null;
  for (const [key, value] of Object.entries(payload as Record<string, unknown>)) {
    if (!NAME.test(key) || typeof value !== 'number' || !Number.isFinite(value)) continue;
    if (value < MIN_EPOCH_MS || value > MAX_EPOCH_MS) continue;
    if (best === null || value > best) best = value;
  }
  return best;
}
