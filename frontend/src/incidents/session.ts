import type { LatLon } from '@cockpit/protocol';

/**
 * Who "you" are in an incident, per browser tab (sessionStorage).
 * A reload keeps you as the same participant instead of creating a second one;
 * a new tab is a new participant, which is how several people are simulated on one machine.
 * Lost when the backend restarts (in-memory store, assumption A8); the page then asks you to join again.
 */
export interface IncidentSession {
  participantId: string;
  token: string;
}

const key = (incidentId: string) => `lir.session.${incidentId}`;

export function loadSession(incidentId: string): IncidentSession | null {
  try {
    const raw = sessionStorage.getItem(key(incidentId));
    if (!raw) return null;
    const s = JSON.parse(raw) as Partial<IncidentSession>;
    return typeof s.participantId === 'string' && typeof s.token === 'string' ? { participantId: s.participantId, token: s.token } : null;
  } catch {
    return null;
  }
}

export function saveSession(incidentId: string, session: IncidentSession): void {
  sessionStorage.setItem(key(incidentId), JSON.stringify(session));
}

export function clearSession(incidentId: string): void {
  sessionStorage.removeItem(key(incidentId));
}

/** Unique id for one user action; a retry of the same action reuses it. */
export function newOpId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `op-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Mocked participant location (assumption A4): `?lat=..&lon=..` in the page URL, else none.
 * Lets tests place simulated participants without real devices.
 */
export function mockedLocation(search: string): LatLon | undefined {
  const p = new URLSearchParams(search);
  const latitude = Number(p.get('lat'));
  const longitude = Number(p.get('lon'));
  if (!p.has('lat') || !p.has('lon') || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return undefined;
  return { latitude, longitude };
}
