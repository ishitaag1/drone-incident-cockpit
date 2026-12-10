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
  markers: MarkerView[];
  messages: MessageView[];
  lastSeq: number;
}

/** A drone as the simulator itself holds it (`GET /api/control/state`): the ground truth. */
export interface SimDrone {
  id: string;
  status: string;
  latitude: number;
  longitude: number;
  height: number;
  heading: number;
  battery: number;
}

export interface SimState {
  running: boolean;
  tick: number;
  drones: Record<string, SimDrone>;
}

export interface FaultRequest {
  kind: string;
  deviceId?: string;
  seconds?: number;
  value?: number;
}

/** An incident event as a given viewer may see it (`GET /api/incidents/:id/events`). */
export interface EventView {
  seq: number;
  id?: string;
  incidentId: string;
  at: number;
  actorId: string | null;
  type: string;
  data: Record<string, unknown>;
}

export interface MarkerView {
  id: string;
  authorId: string;
  label?: string;
  location: { latitude: number; longitude: number };
  createdAt: number;
  removedAt: number | null;
}

export interface MessageView {
  id: string;
  authorId: string;
  text: string;
  to: 'all' | string[];
  createdAt: number;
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
  events: (incidentId: string, token: string, after = 0) =>
    call<{ events: EventView[] }>('GET', `/api/incidents/${encodeURIComponent(incidentId)}/events?after=${after}`, { token }).then((r) => r.events),
  /** Writes used only to probe permissions (what the server refuses); normal actions go through the UI. */
  postMessage: (incidentId: string, token: string | undefined, text: string) =>
    call<unknown>('POST', `/api/incidents/${encodeURIComponent(incidentId)}/messages`, { token, body: { text, to: 'all' } }),
  addMarker: (incidentId: string, token: string | undefined, latitude: number, longitude: number) =>
    call<unknown>('POST', `/api/incidents/${encodeURIComponent(incidentId)}/markers`, { token, body: { location: { latitude, longitude } } }),

  // ---- simulator and environment (the starter kit's control API) ----
  simState: () => call<SimState>('GET', '/api/control/state'),
  command: (deviceId: string, type: 'takeoff' | 'land') => call<unknown>('POST', '/api/control/command', { body: { deviceId, type } }),
  sim: (action: 'reset' | 'start' | 'stop') => call<unknown>('POST', '/api/control/sim', { body: { action } }),
  fault: (req: FaultRequest) => call<unknown>('POST', '/api/control/fault', { body: req }),
  clearFault: (kind: string) => call<unknown>('DELETE', `/api/control/fault/${encodeURIComponent(kind)}`),
};

/** Status code of a refused call, or 0 when it succeeded. For permission checks. */
export async function refusal(p: Promise<unknown>): Promise<number> {
  try {
    await p;
    return 0;
  } catch (e) {
    if (e instanceof ApiError) return e.status;
    throw e;
  }
}

/** Clear every active environment fault. Used by setup/teardown so tests start from a known state. */
export async function clearAllFaults(): Promise<string[]> {
  const { faults } = await api.activeFaults();
  if (faults.length > 0) await api.clearFaults();
  const left = (await api.activeFaults()).faults;
  if (left.length > 0) throw new Error(`faults still active after clearing: ${left.map((f) => f.kind).join(', ')}`);
  return faults.map((f) => f.kind);
}
