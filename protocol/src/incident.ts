/**
 * Live Incident Response: shared types and the one reducer that turns an incident's
 * event log into its current state. The backend uses it to build snapshots and the
 * frontend uses it to apply live events, so both sides derive state the same way.
 *
 * Re-exported from `index.ts`; import from `@cockpit/protocol`.
 * See docs/architecture-proposal.md §3–4.
 */

export type IncidentStatus = 'active' | 'ended';
/** Creator is `lead`, everyone else `responder` (assumption A3). */
export type ParticipantRole = 'lead' | 'responder';
/** `away` = connection lost, `left` = left on purpose or grace period expired (assumption A2). */
export type Presence = 'online' | 'away' | 'left';

export interface LatLon {
  latitude: number;
  longitude: number;
}

export interface Incident {
  id: string;
  title: string;
  status: IncidentStatus;
  /** Server epoch ms. */
  createdAt: number;
  createdBy: string;
  endedAt: number | null;
  endedBy: string | null;
  location: LatLon | null;
  /** Assumption A5: every simulator drone belongs to every incident. */
  droneIds: 'all';
}

export interface Participant {
  id: string;
  incidentId: string;
  /** Name-only identity (assumption A1). Not unique: the id tells people apart. */
  name: string;
  role: ParticipantRole;
  /** Mocked per browser session (assumption A4). */
  location: LatLon | null;
  joinedAt: number;
  leftAt: number | null;
  presence: Presence;
  lastSeenAt: number;
}

export interface MapMarker {
  id: string;
  incidentId: string;
  authorId: string;
  location: LatLon;
  label: string;
  createdAt: number;
  removedAt: number | null;
}

/** `all`, or the participant ids a direct message is addressed to (sender always sees it too). */
export type MessageAudience = 'all' | string[];

export interface ChatMessage {
  id: string;
  incidentId: string;
  authorId: string;
  text: string;
  to: MessageAudience;
  createdAt: number;
}

interface EventBase {
  /** 1, 2, 3 … per incident, assigned by the server, no gaps. */
  seq: number;
  incidentId: string;
  /** Server epoch ms. */
  at: number;
  /** Participant who caused it; null for system and drone events. */
  actorId: string | null;
}

export type IncidentEvent = EventBase &
  (
    | { type: 'incident.started'; data: { incident: Incident } }
    | { type: 'incident.ended'; data: { endedAt: number; endedBy: string } }
    | { type: 'participant.joined'; data: { participant: Participant } }
    | { type: 'participant.left'; data: { participantId: string; leftAt: number } }
    | { type: 'participant.presence'; data: { participantId: string; presence: Presence } }
    | { type: 'marker.added'; data: { marker: MapMarker } }
    | { type: 'marker.removed'; data: { markerId: string; removedAt: number } }
    | { type: 'message.posted'; data: { message: ChatMessage } }
    | { type: 'drone.alert'; data: { deviceId: string; level: 'info' | 'warning' | 'error'; code: string; message: string } }
    /**
     * Stands in for an event this viewer may not see (a direct message to others).
     * It keeps the sequence gap-free so clients can still detect real gaps.
     */
    | { type: 'redacted'; data: Record<string, never> }
  );

export type IncidentEventType = IncidentEvent['type'];

export interface IncidentState {
  incident: Incident | null;
  participants: Participant[];
  markers: MapMarker[];
  messages: ChatMessage[];
  lastSeq: number;
}

/** What a participant receives on join and after reconnect: state as of `lastSeq`. */
export type IncidentSnapshot = IncidentState & { incident: Incident };

export interface IncidentSummary {
  id: string;
  title: string;
  status: IncidentStatus;
  createdAt: number;
  endedAt: number | null;
  location: LatLon | null;
  /** Participants not in `left` state. */
  participantCount: number;
}

// ---- HTTP bodies -----------------------------------------------------------------

export interface StartIncidentRequest {
  title: string;
  name: string;
  location?: LatLon;
  /** Client-generated id; repeating it returns the first result instead of acting twice. */
  opId?: string;
}

export interface JoinIncidentRequest {
  name: string;
  location?: LatLon;
  opId?: string;
}

export interface JoinIncidentResponse {
  participant: Participant;
  /** Send as `x-participant-token` on later calls. Identifies, does not authenticate (A1). */
  token: string;
  snapshot: IncidentSnapshot;
}

export interface AddMarkerRequest {
  location: LatLon;
  label?: string;
  opId?: string;
}

export interface PostMessageRequest {
  text: string;
  to?: MessageAudience;
  opId?: string;
}

export const PARTICIPANT_TOKEN_HEADER = 'x-participant-token';

// ---- Socket ----------------------------------------------------------------------

/** Retained topic with `IncidentSummary[]`; use the normal `Subscribe { topic }`. */
export const INCIDENTS_TOPIC = 'incidents';

export const INCIDENT_SOCKET_EVENTS = {
  /** client → server, with ack: enter an incident's live room. */
  JOIN_ROOM: 'IncidentJoinRoom',
  /** client → server: stop receiving an incident's events. */
  LEAVE_ROOM: 'IncidentLeaveRoom',
  /** server → client: one `IncidentEvent`, already filtered for this participant. */
  EVENT: 'IncidentEvent',
} as const;

export interface JoinRoomRequest {
  incidentId: string;
  token: string;
  /** Last seq the client has applied; the ack carries every event after it. */
  afterSeq: number;
}

export type JoinRoomAck =
  | { ok: true; participantId: string; events: IncidentEvent[] }
  | { ok: false; code: string; error: string };

// ---- Reducer ---------------------------------------------------------------------

export function emptyIncidentState(): IncidentState {
  return { incident: null, participants: [], markers: [], messages: [], lastSeq: 0 };
}

/** `next` = apply it; `duplicate` = already applied, ignore; `gap` = events are missing, fetch them first. */
export function seqStatus(state: IncidentState, event: Pick<IncidentEvent, 'seq'>): 'next' | 'duplicate' | 'gap' {
  if (event.seq <= state.lastSeq) return 'duplicate';
  return event.seq === state.lastSeq + 1 ? 'next' : 'gap';
}

function patchParticipant(list: Participant[], id: string, patch: Partial<Participant>): Participant[] {
  return list.map((p) => (p.id === id ? { ...p, ...patch } : p));
}

/**
 * Applies one event. Pure: returns a new state and never mutates the input.
 * Events that are not the next in sequence are ignored; check `seqStatus` first to
 * tell a harmless duplicate from a gap that needs a refetch.
 */
export function applyIncidentEvent(state: IncidentState, event: IncidentEvent): IncidentState {
  if (seqStatus(state, event) !== 'next') return state;
  const s: IncidentState = { ...state, lastSeq: event.seq };

  switch (event.type) {
    case 'incident.started':
      return { ...s, incident: event.data.incident };
    case 'incident.ended':
      return s.incident
        ? { ...s, incident: { ...s.incident, status: 'ended', endedAt: event.data.endedAt, endedBy: event.data.endedBy } }
        : s;
    case 'participant.joined':
      return { ...s, participants: [...s.participants.filter((p) => p.id !== event.data.participant.id), event.data.participant] };
    case 'participant.left':
      return {
        ...s,
        participants: patchParticipant(s.participants, event.data.participantId, { presence: 'left', leftAt: event.data.leftAt }),
      };
    case 'participant.presence':
      return {
        ...s,
        participants: patchParticipant(s.participants, event.data.participantId, { presence: event.data.presence, lastSeenAt: event.at }),
      };
    case 'marker.added':
      return { ...s, markers: [...s.markers.filter((m) => m.id !== event.data.marker.id), event.data.marker] };
    case 'marker.removed':
      return {
        ...s,
        markers: s.markers.map((m) => (m.id === event.data.markerId ? { ...m, removedAt: event.data.removedAt } : m)),
      };
    case 'message.posted':
      return { ...s, messages: [...s.messages.filter((m) => m.id !== event.data.message.id), event.data.message] };
    case 'drone.alert':
    case 'redacted':
      return s;
    default: {
      const unknown: never = event;
      return unknown;
    }
  }
}

/** Replays a log from the start. */
export function reduceIncidentEvents(events: IncidentEvent[], from: IncidentState = emptyIncidentState()): IncidentState {
  return events.reduce(applyIncidentEvent, from);
}

// ---- Visibility ------------------------------------------------------------------

export function messageVisibleTo(message: ChatMessage, participantId: string): boolean {
  return message.to === 'all' || message.authorId === participantId || message.to.includes(participantId);
}

/** The event as `participantId` may see it: direct messages to others become `redacted`. */
export function eventForViewer(event: IncidentEvent, participantId: string): IncidentEvent {
  if (event.type !== 'message.posted' || messageVisibleTo(event.data.message, participantId)) return event;
  return { seq: event.seq, incidentId: event.incidentId, at: event.at, actorId: null, type: 'redacted', data: {} };
}

// ---- History ------------------------------------------------------------------------

/**
 * Stable identifier of an event: `<incidentId>#<seq>`. `seq` is assigned once by the server
 * and never reused within an incident, so this never changes and never collides.
 */
export function eventId(event: Pick<IncidentEvent, 'incidentId' | 'seq'>): string {
  return `${event.incidentId}#${event.seq}`;
}

/**
 * The one ordering for history. Within an incident, `seq` (server-assigned, gap-free) is the
 * order; `at` is informational and may repeat (two events in the same millisecond).
 * Across incidents (e.g. an export): by `at`, then incident id, then `seq` as tie-breakers.
 */
export function compareEvents(a: IncidentEvent, b: IncidentEvent): number {
  if (a.incidentId === b.incidentId) return a.seq - b.seq;
  return a.at - b.at || (a.incidentId < b.incidentId ? -1 : 1) || a.seq - b.seq;
}

/**
 * What the history records, and what it does not. Shown to users so the record never
 * claims to be a complete audit.
 */
export const RECORDED_EVENT_TYPES: ReadonlyArray<Exclude<IncidentEventType, 'redacted'>> = [
  'incident.started',
  'incident.ended',
  'participant.joined',
  'participant.left',
  // 'participant.presence' exists in the type but nothing emits it yet (away/grace period not built).
  'marker.added',
  'marker.removed',
  'message.posted',
  'drone.alert',
];
