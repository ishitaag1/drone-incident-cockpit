/**
 * Small geodesy helpers for comparing what the map draws with where the simulator says a
 * drone is. Both sides are WGS-84 latitude/longitude in degrees: the simulator works in them,
 * and the map's positions are converted back from Cesium's Earth-centred Cartesian frame
 * (`Cartographic.fromCartesian`) before the test sees them. So the comparison is
 * degrees-to-degrees, and distances are computed here in metres.
 */
export interface LatLon {
  latitude: number;
  longitude: number;
}

const R = 6_371_008.8; // mean Earth radius, m
const rad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance in metres (haversine). Accurate to well under a centimetre at these ranges. */
export function metersBetween(a: LatLon, b: LatLon): number {
  const dLat = rad(b.latitude - a.latitude);
  const dLon = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Local east/north offset of `p` from `origin`, metres (equirectangular; fine within a few km). */
function enu(origin: LatLon, p: LatLon): { e: number; n: number } {
  return {
    e: rad(p.longitude - origin.longitude) * R * Math.cos(rad(origin.latitude)),
    n: rad(p.latitude - origin.latitude) * R,
  };
}

/**
 * Distance in metres from `p` to the straight path between `a` and `b`. Used to bracket a
 * moving drone: truth is sampled just before (a) and just after (b) the map is read, so a
 * correct drawing lies on (or, allowing for delivery lag, just behind) that path.
 */
export function metersToSegment(p: LatLon, a: LatLon, b: LatLon): number {
  const P = enu(a, p);
  const B = enu(a, b);
  const len2 = B.e * B.e + B.n * B.n;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, (P.e * B.e + P.n * B.n) / len2));
  return Math.hypot(P.e - t * B.e, P.n - t * B.n);
}
