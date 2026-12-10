export type MapTiles = 'google' | 'osm';
export type MapTerrain = 'world' | 'flat';

export interface FreshnessSettings {
  /** Data older than this is no longer `live`. */
  liveMs: number;
  /** Data older than this is `stale`. */
  staleMs: number;
  /** Video counts as live only if a new frame was decoded within this time. */
  videoStaleMs: number;
}

declare global {
  interface Window {
    __config?: {
      apiUrl?: string;
      whepUrl?: string;
      orgId?: string;
      mapTiles?: string;
      mapTerrain?: string;
      ionToken?: string;
      freshness?: Partial<FreshnessSettings>;
    };
  }
}

const w = typeof window !== 'undefined' ? window.__config ?? {} : {};

/**
 * Provisional defaults (assumption A6). The official §8.1 thresholds are not available;
 * override any of them with `window.__config.freshness` in `public/config.js`.
 */
const FRESHNESS_DEFAULTS: FreshnessSettings = { liveMs: 2000, staleMs: 5000, videoStaleMs: 3000 };

function freshnessSettings(o: Partial<FreshnessSettings> | undefined): FreshnessSettings {
  const ok = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;
  const out = { ...FRESHNESS_DEFAULTS };
  for (const k of Object.keys(out) as Array<keyof FreshnessSettings>) if (ok(o?.[k])) out[k] = o![k]!;
  if (out.staleMs < out.liveMs) out.staleMs = out.liveMs;
  return out;
}

function asMapTerrain(v: string | undefined): MapTerrain {
  return v === 'flat' ? 'flat' : 'world';
}

function asMapTiles(v: string | undefined): MapTiles {
  return v === 'osm' ? 'osm' : 'google';
}

export const config = {
  apiUrl: w.apiUrl ?? import.meta.env.VITE_API_URL ?? 'http://localhost:4000',
  whepUrl: w.whepUrl ?? import.meta.env.VITE_WHEP_URL ?? 'http://localhost:8889',
  orgId: w.orgId ?? import.meta.env.VITE_ORG_ID ?? 'flytbase',
  mapTiles: asMapTiles(w.mapTiles ?? import.meta.env.VITE_MAP_TILES),
  /** `world` = Cesium World Terrain (falls back to flat if it cannot load), `flat` = ellipsoid. */
  mapTerrain: asMapTerrain(w.mapTerrain ?? import.meta.env.VITE_MAP_TERRAIN),
  /** Optional Cesium ion token; empty uses the token bundled with CesiumJS. */
  ionToken: w.ionToken ?? import.meta.env.VITE_CESIUM_ION_TOKEN ?? '',
  freshness: freshnessSettings(w.freshness),
};
