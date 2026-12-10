import { eventId } from '@cockpit/protocol';
import type { IncidentEvent, Participant } from '@cockpit/protocol';

export interface HistoryRow {
  /** Stable `<incidentId>#<seq>`. */
  id: string;
  seq: number;
  /** Server time the event was recorded. */
  at: number;
  type: IncidentEvent['type'];
  /** Participant who caused it, `null` for system events (drone alerts). */
  actorId: string | null;
  text: string;
  tone: 'normal' | 'warning' | 'error';
}

const MAX_TEXT = 80;
const short = (s: string) => (s.length > MAX_TEXT ? `${s.slice(0, MAX_TEXT - 1)}…` : s);
const coord = (n: number) => n.toFixed(5);

/**
 * One readable line per event, in seq order. `redacted` events (direct messages between
 * other people) are left out: the viewer was not part of them.
 */
export function historyRows(events: IncidentEvent[], participants: Participant[]): HistoryRow[] {
  const names = new Map(participants.map((p) => [p.id, p.name]));
  // Joins inside the log itself also name people (in case `participants` is stale).
  for (const e of events) if (e.type === 'participant.joined') names.set(e.data.participant.id, e.data.participant.name);
  const nameOf = (id: string | null) => (id ? names.get(id) ?? id : 'System');

  const rows: HistoryRow[] = [];
  for (const e of [...events].sort((a, b) => a.seq - b.seq)) {
    const text = describe(e, nameOf);
    if (text === null) continue;
    rows.push({
      id: eventId(e),
      seq: e.seq,
      at: e.at,
      type: e.type,
      actorId: e.actorId,
      text,
      tone: e.type === 'drone.alert' ? (e.data.level === 'error' ? 'error' : e.data.level === 'warning' ? 'warning' : 'normal') : 'normal',
    });
  }
  return rows;
}

function describe(e: IncidentEvent, nameOf: (id: string | null) => string): string | null {
  switch (e.type) {
    case 'incident.started':
      return `${nameOf(e.actorId)} started “${short(e.data.incident.title)}”`;
    case 'incident.ended':
      return `${nameOf(e.data.endedBy)} ended the incident`;
    case 'participant.joined':
      return `${e.data.participant.name} joined as ${e.data.participant.role}`;
    case 'participant.left':
      return `${nameOf(e.data.participantId)} left`;
    case 'participant.presence':
      return `${nameOf(e.data.participantId)} is ${e.data.presence}`;
    case 'marker.added': {
      const m = e.data.marker;
      return `${nameOf(m.authorId)} marked ${m.label ? `“${short(m.label)}”` : 'a spot'} at ${coord(m.location.latitude)}, ${coord(m.location.longitude)}`;
    }
    case 'marker.removed':
      return `${nameOf(e.actorId)} removed marker ${e.data.markerId}`;
    case 'message.posted': {
      const m = e.data.message;
      const to = m.to === 'all' ? 'everyone' : `${m.to.map(nameOf).join(', ')} (direct)`;
      return `${nameOf(m.authorId)} → ${to}: ${short(m.text)}`;
    }
    case 'drone.alert':
      return `${e.data.deviceId} ${e.data.level}: ${short(e.data.message)}`;
    case 'redacted':
      return null;
  }
}
