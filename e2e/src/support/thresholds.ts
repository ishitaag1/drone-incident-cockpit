/**
 * Every timing and distance limit the tests judge the product by, in one place, with where it
 * comes from. None of these come from the official requirements document, which is not
 * available: they are the approved assumptions in docs/traceability-provisional.md (A6 and the
 * "ASSUMPTION" thresholds in its rows). Each can be overridden from the environment, so a real
 * §8 value can be dropped in without touching a test.
 */
const num = (name: string, d: number) => {
  const v = process.env[name];
  return v && Number.isFinite(Number(v)) ? Number(v) : d;
};

export const thresholds = {
  /** A change by one person must reach the others within this (B-02/B-03/B-04/B-07/B-11: "within 3 s"). */
  propagationMs: num('E2E_PROPAGATION_MS', 3_000),

  /** Freshness states, assumption A6: live ≤ 2 s, delayed ≤ 5 s, stale beyond. */
  liveMs: num('E2E_LIVE_MS', 2_000),
  staleMs: num('E2E_STALE_MS', 5_000),
  /** Video counts as frozen after this long without a new frame (A6, product config default). */
  videoStaleMs: num('E2E_VIDEO_STALE_MS', 3_000),
  /**
   * Allowance for the product to notice and redraw: the UI re-evaluates freshness every 500 ms
   * and the simulator ticks every 500 ms, so a state may show up to ~1 s after its threshold.
   */
  reactionMs: num('E2E_REACTION_MS', 1_500),

  /**
   * Map position tolerance for a drone, metres (B-06: "15 m or one update interval").
   * A drone flies at up to 10 m/s and the simulator publishes every 500 ms; with delivery the
   * drawn point may trail the truth by about one second, i.e. ~10 m. 15 m leaves margin, and is
   * still ten times smaller than the ~150 m between neighbouring docks, so a drone drawn at
   * another drone's position (a mix-up) can never pass.
   */
  mapToleranceM: num('E2E_MAP_TOLERANCE_M', 15),
  /** A drone that is not moving must be drawn where it is, give or take conversion rounding. */
  mapStationaryToleranceM: 0.5,

  /** Chat delivery latency budget for the performance check, ms (assumption; no spec value). */
  chatLatencyP95Ms: num('E2E_CHAT_P95_MS', 2_000),
} as const;
