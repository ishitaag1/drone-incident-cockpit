import { useEffect, useState } from 'react';

/**
 * Current time, re-rendered every `intervalMs`. Freshness depends on time passing, not only
 * on new data arriving: when telemetry stops, nothing in the store changes, so without this
 * tick a "live" badge would never turn "stale".
 */
export function useNow(intervalMs = 500): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}
