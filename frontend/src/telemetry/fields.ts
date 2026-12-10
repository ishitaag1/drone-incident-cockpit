/**
 * Schema-tolerant access to telemetry payloads (FR-3.3).
 *
 * `pick*` read one value by path and return `undefined` when it is missing or has the
 * wrong type, so a renamed or removed field shows "unavailable" instead of crashing.
 * `flatten` lists every leaf of a payload, so fields the UI has never heard of are still shown.
 */

export function pick(obj: unknown, path: string): unknown {
  let cur: unknown = obj;
  for (const key of path.split('.')) {
    if (!cur || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[key];
  }
  return cur;
}

export function pickNumber(obj: unknown, path: string): number | undefined {
  const v = pick(obj, path);
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
}

export function pickString(obj: unknown, path: string): string | undefined {
  const v = pick(obj, path);
  return typeof v === 'string' ? v : undefined;
}

export interface Leaf {
  path: string;
  value: string | number | boolean | null;
}

/** Depth-first list of leaves, e.g. `position.latitude`. Arrays are indexed (`list.0`). */
export function flatten(obj: unknown, prefix = '', maxDepth = 5): Leaf[] {
  if (obj === null || obj === undefined) return prefix ? [{ path: prefix, value: null }] : [];
  if (typeof obj !== 'object') {
    const v = typeof obj === 'string' || typeof obj === 'number' || typeof obj === 'boolean' ? obj : String(obj);
    return [{ path: prefix || '(value)', value: v }];
  }
  if (maxDepth <= 0) return [{ path: prefix, value: JSON.stringify(obj) }];
  const out: Leaf[] = [];
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    out.push(...flatten(v, prefix ? `${prefix}.${k}` : k, maxDepth - 1));
  }
  return out;
}

const EPOCH_MS = (n: number) => n > 1e12 && n < 1e13;

export function formatLeaf(leaf: Leaf): string {
  const v = leaf.value;
  if (v === null) return '—';
  if (typeof v === 'number') {
    if (/(^|[._])(timestamp|time)$/i.test(leaf.path) && EPOCH_MS(v)) return new Date(v).toLocaleTimeString();
    return Number.isInteger(v) ? String(v) : v.toFixed(Math.abs(v) < 1 ? 4 : Math.abs(v) < 1000 ? 2 : 1);
  }
  return String(v);
}
