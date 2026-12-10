import { describe, expect, it } from 'vitest';
import {
  applyIncidentEvent,
  emptyIncidentState,
  eventForViewer,
  messageVisibleTo,
  reduceIncidentEvents,
  seqStatus,
} from '../src/index';
import type { ChatMessage, Incident, IncidentEvent, MapMarker, Participant } from '../src/index';

const incident: Incident = {
  id: 'inc-1',
  title: 'Fire at plant',
  status: 'active',
  createdAt: 1000,
  createdBy: 'p-1',
  endedAt: null,
  endedBy: null,
  location: null,
  droneIds: 'all',
};
const person = (id: string, name: string): Participant => ({
  id,
  incidentId: 'inc-1',
  name,
  role: id === 'p-1' ? 'lead' : 'responder',
  location: null,
  joinedAt: 1000,
  leftAt: null,
  presence: 'online',
  lastSeenAt: 1000,
});
const marker: MapMarker = {
  id: 'm-1',
  incidentId: 'inc-1',
  authorId: 'p-2',
  location: { latitude: 18.56, longitude: 73.69 },
  label: 'smoke',
  createdAt: 1300,
  removedAt: null,
};
const dm: ChatMessage = { id: 'msg-1', incidentId: 'inc-1', authorId: 'p-1', text: 'only you', to: ['p-2'], createdAt: 1400 };

const base = { incidentId: 'inc-1' } as const;
const log: IncidentEvent[] = [
  { ...base, seq: 1, at: 1000, actorId: 'p-1', type: 'incident.started', data: { incident } },
  { ...base, seq: 2, at: 1000, actorId: 'p-1', type: 'participant.joined', data: { participant: person('p-1', 'Asha') } },
  { ...base, seq: 3, at: 1200, actorId: 'p-2', type: 'participant.joined', data: { participant: person('p-2', 'Ben') } },
  { ...base, seq: 4, at: 1300, actorId: 'p-2', type: 'marker.added', data: { marker } },
  { ...base, seq: 5, at: 1400, actorId: 'p-1', type: 'message.posted', data: { message: dm } },
  { ...base, seq: 6, at: 1500, actorId: 'p-2', type: 'participant.left', data: { participantId: 'p-2', leftAt: 1500 } },
  { ...base, seq: 7, at: 1600, actorId: 'p-1', type: 'marker.removed', data: { markerId: 'm-1', removedAt: 1600 } },
  { ...base, seq: 8, at: 1700, actorId: 'p-1', type: 'incident.ended', data: { endedAt: 1700, endedBy: 'p-1' } },
];

describe('incident reducer', () => {
  it('replays a log into the expected state', () => {
    const s = reduceIncidentEvents(log);
    expect(s.lastSeq).toBe(8);
    expect(s.incident).toMatchObject({ status: 'ended', endedAt: 1700, endedBy: 'p-1' });
    expect(s.participants.map((p) => [p.id, p.presence])).toEqual([
      ['p-1', 'online'],
      ['p-2', 'left'],
    ]);
    expect(s.markers).toEqual([{ ...marker, removedAt: 1600 }]);
    expect(s.messages).toEqual([dm]);
  });

  it('ignores duplicates and does not apply across a gap', () => {
    const s3 = reduceIncidentEvents(log.slice(0, 3));
    expect(seqStatus(s3, log[1])).toBe('duplicate');
    expect(applyIncidentEvent(s3, log[1])).toBe(s3);
    expect(seqStatus(s3, log[4])).toBe('gap');
    expect(applyIncidentEvent(s3, log[4])).toBe(s3);
    expect(seqStatus(s3, log[3])).toBe('next');
  });

  it('applying the same log twice gives the same state (no duplicate participants or markers)', () => {
    const once = reduceIncidentEvents(log);
    const twice = log.reduce(applyIncidentEvent, once);
    expect(twice).toBe(once);
    expect(once.participants).toHaveLength(2);
  });

  it('does not mutate the previous state', () => {
    const before = reduceIncidentEvents(log.slice(0, 3));
    const copy = structuredClone(before);
    applyIncidentEvent(before, log[3]);
    expect(before).toEqual(copy);
  });

  it('starts empty', () => {
    expect(emptyIncidentState()).toEqual({ incident: null, participants: [], markers: [], messages: [], lastSeq: 0 });
  });
});

describe('message visibility', () => {
  it('direct messages are visible to sender and recipients only', () => {
    expect(messageVisibleTo(dm, 'p-1')).toBe(true);
    expect(messageVisibleTo(dm, 'p-2')).toBe(true);
    expect(messageVisibleTo(dm, 'p-3')).toBe(false);
    expect(messageVisibleTo({ ...dm, to: 'all' }, 'p-3')).toBe(true);
  });

  it('redacts hidden events but keeps their seq so the stream stays gap-free', () => {
    const hidden = eventForViewer(log[4], 'p-3');
    expect(hidden).toEqual({ seq: 5, incidentId: 'inc-1', at: 1400, actorId: null, type: 'redacted', data: {} });
    expect(JSON.stringify(hidden)).not.toContain('only you');
    expect(eventForViewer(log[4], 'p-2')).toBe(log[4]);
    expect(eventForViewer(log[3], 'p-3')).toBe(log[3]);
  });

  it('a viewer replaying a redacted log ends at the same seq without the hidden message', () => {
    const s = reduceIncidentEvents(log.map((e) => eventForViewer(e, 'p-3')));
    expect(s.lastSeq).toBe(8);
    expect(s.messages).toEqual([]);
  });
});
