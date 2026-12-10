import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { IncidentEvent, IncidentSnapshot, Participant } from '@cockpit/protocol';
import { ApiError } from '../../api/client';

vi.mock('../../incidents/api', () => ({ incidentApi: { events: vi.fn() } }));

import { incidentApi } from '../../incidents/api';
import { historyRows } from '../../incidents/history';
import { useIncidentStore } from '../../incidents/incident.store';
import { nextPhase } from '../../incidents/phase';
import { TIMELINE_TESTIDS as TL, timelineEventTestId } from '../../testids';
import { TimelinePanel } from './TimelinePanel';

const fetchEvents = vi.mocked(incidentApi.events);
const flush = () => act(() => new Promise((r) => setTimeout(r, 0)));

const person = (id: string, name: string, role: Participant['role'] = 'responder'): Participant => ({
  id,
  incidentId: 'inc-1',
  name,
  role,
  location: null,
  joinedAt: 1,
  leftAt: null,
  presence: 'online',
  lastSeenAt: 1,
});
const asha = person('p-1', 'Asha', 'lead');
const ben = person('p-2', 'Ben');
const cara = person('p-3', 'Cara');
const incident = { id: 'inc-1', title: 'Warehouse fire', status: 'active' as const, createdAt: 1, createdBy: 'p-1', endedAt: null, endedBy: null, location: null, droneIds: 'all' as const };

/** The log as Cara (who joined last) receives it: Ben's direct message to Asha is redacted. */
const log: IncidentEvent[] = [
  { seq: 1, incidentId: 'inc-1', at: 1000, actorId: 'p-1', type: 'incident.started', data: { incident } },
  { seq: 2, incidentId: 'inc-1', at: 1000, actorId: 'p-1', type: 'participant.joined', data: { participant: asha } },
  { seq: 3, incidentId: 'inc-1', at: 2000, actorId: 'p-2', type: 'participant.joined', data: { participant: ben } },
  {
    seq: 4,
    incidentId: 'inc-1',
    at: 3000,
    actorId: 'p-1',
    type: 'marker.added',
    data: { marker: { id: 'm-1', incidentId: 'inc-1', authorId: 'p-1', location: { latitude: 18.566038, longitude: 73.696711 }, label: 'Fire front', createdAt: 3000, removedAt: null } },
  },
  { seq: 5, incidentId: 'inc-1', at: 3000, actorId: null, type: 'redacted', data: {} },
  {
    seq: 6,
    incidentId: 'inc-1',
    at: 4000,
    actorId: 'p-1',
    type: 'message.posted',
    data: { message: { id: 'msg-2', incidentId: 'inc-1', authorId: 'p-1', text: 'Stage at the north gate', to: 'all', createdAt: 4000 } },
  },
  { seq: 7, incidentId: 'inc-1', at: 4000, actorId: null, type: 'drone.alert', data: { deviceId: 'drone-2', level: 'warning', code: 'battery_low', message: 'Battery at 20%' } },
  { seq: 8, incidentId: 'inc-1', at: 5000, actorId: 'p-3', type: 'participant.joined', data: { participant: cara } },
];

function loadAsLateJoiner() {
  const snap: IncidentSnapshot = { incident, participants: [asha, ben, cara], markers: [], messages: [], lastSeq: 8 };
  useIncidentStore.getState().clear();
  useIncidentStore.getState().load('inc-1', snap);
}

describe('history rows', () => {
  it('describes each event with its actor, in seq order, and leaves out redacted ones', () => {
    const rows = historyRows([...log].reverse(), [asha, ben, cara]);
    expect(rows.map((r) => [r.id, r.text])).toEqual([
      ['inc-1#1', 'Asha started “Warehouse fire”'],
      ['inc-1#2', 'Asha joined as lead'],
      ['inc-1#3', 'Ben joined as responder'],
      ['inc-1#4', 'Asha marked “Fire front” at 18.56604, 73.69671'],
      ['inc-1#6', 'Asha → everyone: Stage at the north gate'],
      ['inc-1#7', 'drone-2 warning: Battery at 20%'],
      ['inc-1#8', 'Cara joined as responder'],
    ]);
    expect(rows.find((r) => r.seq === 7)).toMatchObject({ actorId: null, tone: 'warning' });
  });
});

describe('incident store history', () => {
  beforeEach(loadAsLateJoiner);

  it('merges a full fetch and live events once each, in seq order', () => {
    const s = useIncidentStore.getState;
    s().mergeHistory(log.slice(4), false);
    s().mergeHistory(log, true); // overlaps the first batch
    s().mergeHistory(log.slice(2, 5)); // duplicates again
    expect(s().history.map((e) => e.seq)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(s().historyLoaded).toBe(true);

    const live: IncidentEvent = { seq: 9, incidentId: 'inc-1', at: 6000, actorId: 'p-2', type: 'participant.left', data: { participantId: 'p-2', leftAt: 6000 } };
    expect(s().receive([live])).toBe('applied');
    expect(s().receive([live])).toBe('duplicate');
    expect(s().history.map((e) => e.seq)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('does not add events past a gap until the gap is filled', () => {
    const s = useIncidentStore.getState;
    const ahead: IncidentEvent = { seq: 11, incidentId: 'inc-1', at: 7000, actorId: 'p-2', type: 'participant.left', data: { participantId: 'p-2', leftAt: 7000 } };
    expect(s().receive([ahead])).toBe('gap');
    expect(s().history.some((e) => e.seq === 11)).toBe(false);
  });

  it('ignores events from another incident', () => {
    useIncidentStore.getState().mergeHistory([{ ...log[0], incidentId: 'inc-2' }], true);
    expect(useIncidentStore.getState().history).toEqual([]);
  });
});

describe('TimelinePanel', () => {
  beforeEach(() => {
    loadAsLateJoiner();
    fetchEvents.mockReset();
  });

  it('shows a late joiner what happened before they joined, from seq 1', async () => {
    fetchEvents.mockResolvedValue(log);
    render(<TimelinePanel incidentId="inc-1" session={{ participantId: 'p-3', token: 'tok-c' }} participants={[asha, ben, cara]} />);
    expect(screen.getByTestId(TL.loading)).toBeInTheDocument();
    await flush();

    expect(fetchEvents).toHaveBeenCalledWith('inc-1', 'tok-c', 0);
    expect(screen.getByTestId(TL.count)).toHaveTextContent('7');
    expect(screen.getByTestId(timelineEventTestId(4))).toHaveAttribute('data-actor-id', 'p-1');
    expect(screen.getByTestId(timelineEventTestId(4))).toHaveTextContent('Fire front');
    expect(screen.queryByTestId(timelineEventTestId(5))).toBeNull(); // redacted
    expect(screen.getByTestId(TL.scope)).toHaveTextContent('Not recorded');
  });

  it('shows a load error with Retry, and recovers', async () => {
    fetchEvents.mockRejectedValueOnce(new ApiError('Network error', 0)).mockResolvedValueOnce(log);
    render(<TimelinePanel incidentId="inc-1" session={{ participantId: 'p-3', token: 'tok-c' }} participants={[asha, ben, cara]} />);
    await flush();
    expect(screen.getByTestId(TL.error)).toBeInTheDocument();
    fireEvent.click(screen.getByTestId(TL.retry));
    await flush();
    expect(screen.queryByTestId(TL.error)).toBeNull();
    expect(screen.getByTestId(TL.count)).toHaveTextContent('7');
  });
});

describe('review phase', () => {
  it('is reachable only from loading, and ignores join/leave actions', () => {
    expect(nextPhase({ kind: 'loading' }, { type: 'LOADED_REVIEW' })).toEqual({ kind: 'review' });
    expect(nextPhase({ kind: 'joined' }, { type: 'LOADED_REVIEW' })).toEqual({ kind: 'joined' });
    expect(nextPhase({ kind: 'review' }, { type: 'LEAVE_START' })).toEqual({ kind: 'review' });
    expect(nextPhase({ kind: 'review' }, { type: 'END_START' })).toEqual({ kind: 'review' });
  });
});
