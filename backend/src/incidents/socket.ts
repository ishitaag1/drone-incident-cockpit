import type { Server, Socket } from 'socket.io';
import { INCIDENTS_TOPIC, INCIDENT_SOCKET_EVENTS, eventForViewer } from '@cockpit/protocol';
import type { IncidentEvent, JoinRoomAck, JoinRoomRequest } from '@cockpit/protocol';
import type { RetainedStore } from '../socket/retained.js';
import { defect } from '../defects.js';
import { IncidentError, type IncidentStore } from './store.js';

/**
 * What one viewer receives live. Injected defect D5: a new marker reaches only its author;
 * everyone else gets a placeholder in its place (no gap, so nothing triggers a re-fetch) and
 * only sees the marker after reloading.
 */
export function liveEventFor(event: IncidentEvent, viewerId: string): IncidentEvent {
  if (defect('D5') && event.type === 'marker.added' && event.actorId !== viewerId) {
    return { seq: event.seq, incidentId: event.incidentId, at: event.at, actorId: null, type: 'redacted', data: {} };
  }
  return eventForViewer(event, viewerId);
}

const roomOf = (incidentId: string) => `incident:${incidentId}`;
/** Events that change what the lobby list shows. */
const LOBBY_EVENTS = new Set<IncidentEvent['type']>(['incident.started', 'incident.ended', 'participant.joined', 'participant.left']);

/** Per socket: incidentId → participantId it joined the room as. */
type Memberships = Map<string, string>;
const memberships = (s: Socket): Memberships => (s.data.incidents ??= new Map<string, string>());

/**
 * Live incident updates on the existing `/` namespace.
 *
 * - `IncidentJoinRoom` (ack) checks the token, joins `incident:<id>` and replies with every
 *   event after `afterSeq`. Room join and replay run in one synchronous step, so no event
 *   can fall between them.
 * - Every appended event is sent to each socket in the room, filtered for that socket's
 *   participant (direct messages become `redacted`). Iteration is synchronous, so each
 *   socket receives events in seq order.
 * - The lobby list is kept in the retained `incidents` topic.
 *
 * Incident traffic deliberately does not go through the telemetry `publish()` path, so the
 * `socket-drop` / `socket-delay` telemetry faults do not touch it (architecture §4).
 * `socket-kick` and `socket-refuse` still do, and clients recover by rejoining with `afterSeq`.
 */
export function attachIncidentSocket(io: Server, store: IncidentStore, retained: RetainedStore): void {
  const nsp = io.of('/');

  const publishLobby = () => {
    const list = store.list();
    retained.set(INCIDENTS_TOPIC, list);
    nsp.to(INCIDENTS_TOPIC).emit(INCIDENTS_TOPIC, list);
  };
  publishLobby();

  // One store call can append several events (start = incident.started + participant.joined).
  // Coalesce them so the lobby never sees the in-between state (an incident with 0 people).
  let lobbyQueued = false;
  const queueLobby = () => {
    if (lobbyQueued) return;
    lobbyQueued = true;
    queueMicrotask(() => {
      lobbyQueued = false;
      publishLobby();
    });
  };

  store.onEvent((event) => {
    const ids = nsp.adapter.rooms.get(roomOf(event.incidentId));
    for (const sid of ids ?? []) {
      const socket = nsp.sockets.get(sid);
      const pid = socket && memberships(socket).get(event.incidentId);
      if (socket && pid) socket.emit(INCIDENT_SOCKET_EVENTS.EVENT, liveEventFor(event, pid));
    }
    if (LOBBY_EVENTS.has(event.type)) queueLobby();
  });

  nsp.on('connection', (socket) => {
    socket.on(INCIDENT_SOCKET_EVENTS.JOIN_ROOM, (req: Partial<JoinRoomRequest>, ack?: (a: JoinRoomAck) => void) => {
      const reply = (a: JoinRoomAck) => (typeof ack === 'function' ? ack(a) : undefined);
      try {
        if (typeof req?.incidentId !== 'string') throw new IncidentError(400, 'invalid_input', 'incidentId is required');
        const after = Number(req.afterSeq ?? 0);
        if (!Number.isInteger(after) || after < 0) throw new IncidentError(400, 'invalid_input', 'afterSeq must be a non-negative integer');
        const pid = store.authenticate(req.incidentId, req.token);
        memberships(socket).set(req.incidentId, pid);
        socket.join(roomOf(req.incidentId));
        reply({ ok: true, participantId: pid, events: store.events(req.incidentId, pid, after) });
      } catch (e) {
        if (e instanceof IncidentError) return reply({ ok: false, code: e.code, error: e.message });
        console.error('[incidents] join room failed', e);
        reply({ ok: false, code: 'internal', error: 'internal error' });
      }
    });

    socket.on(INCIDENT_SOCKET_EVENTS.LEAVE_ROOM, (req: { incidentId?: unknown }) => {
      if (typeof req?.incidentId !== 'string') return;
      memberships(socket).delete(req.incidentId);
      socket.leave(roomOf(req.incidentId));
    });
  });
}
