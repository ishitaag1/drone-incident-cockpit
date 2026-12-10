import { env } from './env.js';

/**
 * Authoritative reads from the running backend, over HTTP only (no product code imported).
 * Tests use these to check that what a user sees matches what the server actually holds.
 * Types are declared here, from the documented API, not imported from the product.
 */
export interface Health {
  status: string;
  simulator: 'connected' | 'disconnected';
  video: 'up' | 'down';
}

export interface ParticipantView {
  id: string;
  name: string;
  role: string;
  presence: string;
}

export interface IncidentSnapshotView {
  incident: { id: string; title: string; status: 'active' | 'ended'; createdBy: string };
  participants: ParticipantView[];
  lastSeq: number;
}

export interface IncidentSummaryView {
  id: string;
  title: string;
  status: 'active' | 'ended';
  participantCount: number;
}

const TOKEN_HEADER = 'x-participant-token';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: string,
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(method: string, path: string, opts: { token?: string; body?: unknown; timeoutMs?: number } = {}): Promise<T> {
  const res = await fetch(`${env.apiUrl}${path}`, {
    method,
    headers: {
      ...(opts.body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(opts.token ? { [TOKEN_HEADER]: opts.token } : {}),
    },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    signal: AbortSignal.timeout(opts.timeoutMs ?? 5_000),
  });
  const text = await res.text();
  if (!res.ok) throw new ApiError(res.status, text, `${method} ${path} → ${res.status} ${text.slice(0, 200)}`);
  return (text ? JSON.parse(text) : undefined) as T;
}

export const api = {
  health: () => call<Health>('GET', '/api/health'),
  activeFaults: () => call<{ faults: Array<{ kind: string }> }>('GET', '/api/control/fault'),
  clearFaults: () => call<{ faults: Array<{ kind: string }> }>('DELETE', '/api/control/fault'),
  incidents: () => call<{ incidents: IncidentSummaryView[] }>('GET', '/api/incidents').then((r) => r.incidents),
  snapshot: (incidentId: string, token: string) => call<IncidentSnapshotView>('GET', `/api/incidents/${encodeURIComponent(incidentId)}`, { token }),
  end: (incidentId: string, token: string) => call<unknown>('POST', `/api/incidents/${encodeURIComponent(incidentId)}/end`, { token }),
};

/** Clear every active environment fault. Used by setup/teardown so tests start from a known state. */
export async function clearAllFaults(): Promise<string[]> {
  const { faults } = await api.activeFaults();
  if (faults.length > 0) await api.clearFaults();
  const left = (await api.activeFaults()).faults;
  if (left.length > 0) throw new Error(`faults still active after clearing: ${left.map((f) => f.kind).join(', ')}`);
  return faults.map((f) => f.kind);
}
