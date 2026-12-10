import { randomUUID } from 'node:crypto';
import { applyIncidentEvent, emptyIncidentState, eventForViewer, messageVisibleTo } from '@cockpit/protocol';
import type {
  ChatMessage,
  Incident,
  IncidentEvent,
  IncidentSnapshot,
  IncidentState,
  IncidentSummary,
  JoinIncidentResponse,
  LatLon,
  MapMarker,
  MessageAudience,
  Participant,
} from '@cockpit/protocol';

/** A rejected request. `status` is the HTTP status the router answers with. */
export class IncidentError extends Error {
  constructor(
    readonly status: 400 | 401 | 403 | 404 | 409,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export const LIMITS = { title: 120, name: 60, label: 60, text: 1000 } as const;

/** Distributes the union over each event type so callers can pass `{ type, data }` without `seq`/`at`. */
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
type NewEvent = DistributiveOmit<IncidentEvent, 'seq' | 'incidentId' | 'at'>;
export type IncidentListener = (event: IncidentEvent) => void;

interface Room {
  log: IncidentEvent[];
  state: IncidentState;
  /** token → participant id */
  tokens: Map<string, string>;
  /** opId → result of the first request with that opId */
  ops: Map<string, unknown>;
}

export interface IncidentStoreOptions {
  now?: () => number;
  newToken?: () => string;
}

// ---- input checks ------------------------------------------------------------------

function text(v: unknown, field: string, max: number, required = true): string {
  if (v === undefined || v === null) {
    if (required) throw new IncidentError(400, 'invalid_input', `${field} is required`);
    return '';
  }
  if (typeof v !== 'string') throw new IncidentError(400, 'invalid_input', `${field} must be a string`);
  const t = v.trim();
  if (required && t.length === 0) throw new IncidentError(400, 'invalid_input', `${field} is required`);
  if (t.length > max) throw new IncidentError(400, 'invalid_input', `${field} must be at most ${max} characters`);
  return t;
}

function latLon(v: unknown, field: string, required: boolean): LatLon | null {
  if (v === undefined || v === null) {
    if (required) throw new IncidentError(400, 'invalid_input', `${field} is required`);
    return null;
  }
  const o = v as Partial<LatLon>;
  const ok =
    typeof o.latitude === 'number' && Number.isFinite(o.latitude) && Math.abs(o.latitude) <= 90 &&
    typeof o.longitude === 'number' && Number.isFinite(o.longitude) && Math.abs(o.longitude) <= 180;
  if (!ok) throw new IncidentError(400, 'invalid_input', `${field} must be { latitude: -90..90, longitude: -180..180 }`);
  return { latitude: o.latitude!, longitude: o.longitude! };
}

function opIdOf(v: unknown): string | undefined {
  if (v === undefined || v === null) return undefined;
  if (typeof v !== 'string' || v.length === 0 || v.length > 100) {
    throw new IncidentError(400, 'invalid_input', 'opId must be a non-empty string of at most 100 characters');
  }
  return v;
}

/**
 * In-memory incidents (assumption A8: lost on restart, like the rest of the starter kit).
 * Every change is appended to the incident's log with the next sequence number and then
 * folded into its state with the shared reducer, so the log is the source of truth.
 * Node runs this single-threaded, which is what makes the per-incident order total.
 */
export class IncidentStore {
  private rooms = new Map<string, Room>();
  /** opId → result, for start requests (there is no room yet to scope them to). */
  private startOps = new Map<string, unknown>();
  private listeners = new Set<IncidentListener>();
  private counters = { incident: 0, participant: 0, marker: 0, message: 0 };
  private readonly now: () => number;
  private readonly newToken: () => string;

  constructor(opts: IncidentStoreOptions = {}) {
    this.now = opts.now ?? (() => Date.now());
    this.newToken = opts.newToken ?? (() => randomUUID());
  }

  /** Called with every appended event, unfiltered. The socket layer (P2) filters per viewer. */
  onEvent(listener: IncidentListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  // ---- reads -----------------------------------------------------------------------

  list(): IncidentSummary[] {
    return [...this.rooms.values()].map(({ state }) => {
      const inc = state.incident!;
      return {
        id: inc.id,
        title: inc.title,
        status: inc.status,
        createdAt: inc.createdAt,
        endedAt: inc.endedAt,
        location: inc.location,
        participantCount: state.participants.filter((p) => p.presence !== 'left').length,
      };
    });
  }

  /** Participant id for a token, or a 401. */
  authenticate(incidentId: string, token: unknown): string {
    const room = this.room(incidentId);
    const pid = typeof token === 'string' ? room.tokens.get(token) : undefined;
    if (!pid) throw new IncidentError(401, 'unknown_token', 'missing or unknown participant token');
    return pid;
  }

  snapshot(incidentId: string, viewerId: string): IncidentSnapshot {
    const { state } = this.room(incidentId);
    return {
      ...state,
      incident: state.incident!,
      messages: state.messages.filter((m) => messageVisibleTo(m, viewerId)),
    };
  }

  /** Events with `seq > after`, as `viewerId` may see them. */
  events(incidentId: string, viewerId: string, after = 0): IncidentEvent[] {
    return this.room(incidentId)
      .log.filter((e) => e.seq > after)
      .map((e) => eventForViewer(e, viewerId));
  }

  // ---- writes ----------------------------------------------------------------------

  start(body: { title?: unknown; name?: unknown; location?: unknown; opId?: unknown }): JoinIncidentResponse {
    const opId = opIdOf(body.opId);
    if (opId && this.startOps.has(opId)) return this.startOps.get(opId) as JoinIncidentResponse;

    const title = text(body.title, 'title', LIMITS.title);
    const name = text(body.name, 'name', LIMITS.name);
    const location = latLon(body.location, 'location', false);
    const at = this.now();
    const incidentId = `inc-${++this.counters.incident}`;
    const participant = this.newParticipant(incidentId, name, 'lead', location, at);
    const incident: Incident = {
      id: incidentId,
      title,
      status: 'active',
      createdAt: at,
      createdBy: participant.id,
      endedAt: null,
      endedBy: null,
      location,
      droneIds: 'all',
    };
    const room: Room = { log: [], state: emptyIncidentState(), tokens: new Map(), ops: new Map() };
    this.rooms.set(incidentId, room);

    this.append(room, incidentId, at, { type: 'incident.started', actorId: participant.id, data: { incident } });
    this.append(room, incidentId, at, { type: 'participant.joined', actorId: participant.id, data: { participant } });
    const token = this.newToken();
    room.tokens.set(token, participant.id);

    const result: JoinIncidentResponse = { participant, token, snapshot: this.snapshot(incidentId, participant.id) };
    if (opId) this.startOps.set(opId, result);
    return result;
  }

  join(incidentId: string, body: { name?: unknown; location?: unknown; opId?: unknown }): JoinIncidentResponse {
    const room = this.room(incidentId);
    const opId = opIdOf(body.opId);
    if (opId && room.ops.has(`join:${opId}`)) return room.ops.get(`join:${opId}`) as JoinIncidentResponse;
    this.requireActive(room);

    const name = text(body.name, 'name', LIMITS.name);
    const location = latLon(body.location, 'location', false);
    const at = this.now();
    const participant = this.newParticipant(incidentId, name, 'responder', location, at);
    this.append(room, incidentId, at, { type: 'participant.joined', actorId: participant.id, data: { participant } });
    const token = this.newToken();
    room.tokens.set(token, participant.id);

    const result: JoinIncidentResponse = { participant, token, snapshot: this.snapshot(incidentId, participant.id) };
    if (opId) room.ops.set(`join:${opId}`, result);
    return result;
  }

  /** Leaving twice is not an error: the second call changes nothing. */
  leave(incidentId: string, participantId: string): void {
    const room = this.room(incidentId);
    this.requireActive(room);
    const p = room.state.participants.find((x) => x.id === participantId);
    if (!p || p.presence === 'left') return;
    const at = this.now();
    this.append(room, incidentId, at, { type: 'participant.left', actorId: participantId, data: { participantId, leftAt: at } });
  }

  end(incidentId: string, participantId: string): Incident {
    const room = this.room(incidentId);
    this.requireActive(room);
    this.requirePresent(room, participantId);
    const at = this.now();
    this.append(room, incidentId, at, { type: 'incident.ended', actorId: participantId, data: { endedAt: at, endedBy: participantId } });
    return room.state.incident!;
  }

  addMarker(incidentId: string, participantId: string, body: { location?: unknown; label?: unknown; opId?: unknown }): MapMarker {
    const room = this.room(incidentId);
    const opId = opIdOf(body.opId);
    const key = opId && `marker:${participantId}:${opId}`;
    if (key && room.ops.has(key)) return room.ops.get(key) as MapMarker;
    this.requireActive(room);
    this.requirePresent(room, participantId);

    const location = latLon(body.location, 'location', true)!;
    const label = text(body.label, 'label', LIMITS.label, false);
    const at = this.now();
    const marker: MapMarker = {
      id: `m-${++this.counters.marker}`,
      incidentId,
      authorId: participantId,
      location,
      label,
      createdAt: at,
      removedAt: null,
    };
    this.append(room, incidentId, at, { type: 'marker.added', actorId: participantId, data: { marker } });
    if (key) room.ops.set(key, marker);
    return marker;
  }

  removeMarker(incidentId: string, participantId: string, markerId: string): void {
    const room = this.room(incidentId);
    this.requireActive(room);
    this.requirePresent(room, participantId);
    const marker = room.state.markers.find((m) => m.id === markerId);
    if (!marker) throw new IncidentError(404, 'unknown_marker', `no marker ${markerId}`);
    if (marker.removedAt !== null) return;
    const at = this.now();
    this.append(room, incidentId, at, { type: 'marker.removed', actorId: participantId, data: { markerId, removedAt: at } });
  }

  postMessage(incidentId: string, participantId: string, body: { text?: unknown; to?: unknown; opId?: unknown }): ChatMessage {
    const room = this.room(incidentId);
    const opId = opIdOf(body.opId);
    const key = opId && `message:${participantId}:${opId}`;
    if (key && room.ops.has(key)) return room.ops.get(key) as ChatMessage;
    this.requireActive(room);
    this.requirePresent(room, participantId);

    const msgText = text(body.text, 'text', LIMITS.text);
    const to = this.audience(room, participantId, body.to);
    const at = this.now();
    const message: ChatMessage = { id: `msg-${++this.counters.message}`, incidentId, authorId: participantId, text: msgText, to, createdAt: at };
    this.append(room, incidentId, at, { type: 'message.posted', actorId: participantId, data: { message } });
    if (key) room.ops.set(key, message);
    return message;
  }

  // ---- internals -------------------------------------------------------------------

  private room(incidentId: string): Room {
    const room = this.rooms.get(incidentId);
    if (!room) throw new IncidentError(404, 'unknown_incident', `no incident ${incidentId}`);
    return room;
  }

  private requireActive(room: Room): void {
    if (room.state.incident?.status !== 'active') throw new IncidentError(409, 'incident_ended', 'incident has ended');
  }

  private requirePresent(room: Room, participantId: string): void {
    const p = room.state.participants.find((x) => x.id === participantId);
    if (!p || p.presence === 'left') throw new IncidentError(403, 'participant_left', 'participant has left this incident');
  }

  private audience(room: Room, senderId: string, to: unknown): MessageAudience {
    if (to === undefined || to === null || to === 'all') return 'all';
    if (!Array.isArray(to) || to.length === 0 || !to.every((x) => typeof x === 'string')) {
      throw new IncidentError(400, 'invalid_input', "to must be 'all' or a non-empty list of participant ids");
    }
    const ids = [...new Set(to as string[])].filter((id) => id !== senderId);
    const known = new Set(room.state.participants.map((p) => p.id));
    const unknown = ids.filter((id) => !known.has(id));
    if (unknown.length > 0) throw new IncidentError(400, 'invalid_input', `unknown participant(s): ${unknown.join(', ')}`);
    if (ids.length === 0) throw new IncidentError(400, 'invalid_input', 'a direct message needs at least one other recipient');
    return ids;
  }

  private newParticipant(incidentId: string, name: string, role: Participant['role'], location: LatLon | null, at: number): Participant {
    return {
      id: `p-${++this.counters.participant}`,
      incidentId,
      name,
      role,
      location,
      joinedAt: at,
      leftAt: null,
      presence: 'online',
      lastSeenAt: at,
    };
  }

  private append(room: Room, incidentId: string, at: number, partial: NewEvent): IncidentEvent {
    const event = { ...partial, seq: room.state.lastSeq + 1, incidentId, at } as IncidentEvent;
    room.log.push(event);
    room.state = applyIncidentEvent(room.state, event);
    for (const l of this.listeners) l(event);
    return event;
  }
}
