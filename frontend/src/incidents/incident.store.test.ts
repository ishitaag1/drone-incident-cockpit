import { beforeEach, describe, expect, it } from 'vitest';
import type { IncidentEvent, IncidentSnapshot, Participant } from '@cockpit/protocol';
import { useIncidentStore } from './incident.store';

const person = (id: string, name: string): Participant => ({
  id,
  incidentId: 'inc-1',
  name,
  role: 'responder',
  location: null,
  joinedAt: 1,
  leftAt: null,
  presence: 'online',
  lastSeenAt: 1,
});

const snapshot: IncidentSnapshot = {
  incident: {
    id: 'inc-1',
    title: 'Fire',
    status: 'active',
    createdAt: 1,
    createdBy: 'p-1',
    endedAt: null,
    endedBy: null,
    location: null,
    droneIds: 'all',
  },
  participants: [person('p-1', 'Asha')],
  markers: [],
  messages: [],
  lastSeq: 2,
};

const joined = (seq: number, id: string, name: string): IncidentEvent => ({
  seq,
  incidentId: 'inc-1',
  at: seq,
  actorId: id,
  type: 'participant.joined',
  data: { participant: person(id, name) },
});

describe('incident store', () => {
  beforeEach(() => {
    useIncidentStore.getState().clear();
    useIncidentStore.getState().load('inc-1', snapshot);
  });

  it('applies the next event and reports duplicates without double-applying', () => {
    const s = useIncidentStore.getState();
    expect(s.receive([joined(3, 'p-2', 'Ben')])).toBe('applied');
    expect(s.receive([joined(3, 'p-2', 'Ben')])).toBe('duplicate');
    const { state } = useIncidentStore.getState();
    expect(state.lastSeq).toBe(3);
    expect(state.participants.map((p) => p.name)).toEqual(['Asha', 'Ben']);
  });

  it('stops at a gap and leaves state untouched past it', () => {
    expect(useIncidentStore.getState().receive([joined(5, 'p-4', 'Dev')])).toBe('gap');
    expect(useIncidentStore.getState().state.lastSeq).toBe(2);
  });

  it('applies out-of-order batches once the gap is filled', () => {
    const s = useIncidentStore.getState();
    expect(s.receive([joined(4, 'p-3', 'Cara'), joined(3, 'p-2', 'Ben')])).toBe('applied');
    expect(useIncidentStore.getState().state.participants.map((p) => p.id)).toEqual(['p-1', 'p-2', 'p-3']);
  });

  it('ignores events for another incident', () => {
    const other = { ...joined(3, 'p-9', 'X'), incidentId: 'inc-2' };
    expect(useIncidentStore.getState().receive([other])).toBe('duplicate');
    expect(useIncidentStore.getState().state.participants).toHaveLength(1);
  });
});
