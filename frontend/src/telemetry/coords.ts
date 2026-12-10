/**
 * Coordinate checks for anything the map draws. Telemetry may change shape (FR-3.3): a field
 * can go missing, become a string or carry garbage. Cesium throws (`DeveloperError`) on a
 * non-number latitude/longitude, and silently produces NaN positions on NaN, so a single bad
 * payload would otherwise break drawing for every frame after it.
 */
export interface LatLonDeg {
  latitude: number;
  longitude: number;
}

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** The point as numbers, or null when it is not a usable WGS-84 position. */
export function validLatLon(p: { latitude?: unknown; longitude?: unknown } | null | undefined): LatLonDeg | null {
  if (!p || !finite(p.latitude) || !finite(p.longitude)) return null;
  if (Math.abs(p.latitude) > 90 || Math.abs(p.longitude) > 180) return null;
  return { latitude: p.latitude, longitude: p.longitude };
}

/** A height-like value, or `fallback` when it is missing or not a finite number. */
export function finiteOr(v: unknown, fallback: number): number {
  return finite(v) ? v : fallback;
}
