import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ChatMessage, IncidentEvent, IncidentSnapshot, Participant } from '@cockpit/protocol';
import { ApiError } from '../../api/client';

vi.mock('../../incidents/api', () => ({ incidentApi: { postMessage: vi.fn(), addMarker: vi.fn() } }));

import { incidentApi } from '../../incidents/api';
import { useIncidentStore } from '../../incidents/incident.store';
import { AUTO_RETRY_DELAYS_MS, useOutbox } from '../../incidents/outbox';
import { CHAT_TESTIDS as C, chatMessageTestId } from '../../testids';
import { ChatPanel } from './ChatPanel';

const post = vi.mocked(incidentApi.postMessage);
const flush = () => act(() => new Promise((r) => setTimeout(r, 0)));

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
const people = [person('p-1', 'Asha'), person('p-2', 'Ben'), person('p-3', 'Cara')];
const session = { incidentId: 'inc-1', participantId: 'p-1', token: 'tok' };

function load(messages: ChatMessage[] = []) {
  const snap: IncidentSnapshot = {
    incident: { id: 'inc-1', title: 'Fire', status: 'active', createdAt: 1, createdBy: 'p-1', endedAt: null, endedBy: null, location: null, droneIds: 'all' },
    participants: people,
    markers: [],
    messages,
    lastSeq: 4,
  };
  useIncidentStore.getState().load('inc-1', snap);
}

const posted = (seq: number, message: ChatMessage): IncidentEvent => ({
  seq,
  incidentId: 'inc-1',
  at: message.createdAt,
  actorId: message.authorId,
  type: 'message.posted',
  data: { message },
});

describe('ChatPanel', () => {
  beforeEach(() => {
    useOutbox.getState().clear();
    post.mockReset();
  });

  it('shows the empty state, then a sent message exactly once after the server echo', async () => {
    load();
    const stored: ChatMessage = { id: 'msg-1', incidentId: 'inc-1', authorId: 'p-1', text: 'On my way', to: 'all', createdAt: 5 };
    post.mockResolvedValue(stored);
    render(<ChatPanel incidentId="inc-1" session={session} participants={people} ended={false} />);
    expect(screen.getByTestId(C.empty)).toBeInTheDocument();

    fireEvent.change(screen.getByTestId(C.input), { target: { value: '  On my way ' } });
    fireEvent.click(screen.getByTestId(C.send));
    fireEvent.click(screen.getByTestId(C.send)); // second click: the box is already empty
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0][2]).toMatchObject({ text: 'On my way', to: 'all' });
    expect(screen.getByTestId(C.pending)).toHaveAttribute('data-status', 'sending');

    await flush(); // server accepted; the log event has not arrived yet
    // Accepted but not yet in the log: still shown once, as ours, awaiting the log.
    expect(screen.queryAllByText('On my way')).toHaveLength(1);
    expect(screen.getByTestId(C.pending)).toHaveTextContent('sent · syncing');

    act(() => void useIncidentStore.getState().receive([posted(5, stored)]));
    await flush();
    expect(screen.queryByTestId(C.pending)).toBeNull();
    expect(screen.getByTestId(chatMessageTestId('msg-1'))).toHaveAttribute('data-status', 'sent');
    expect(screen.queryAllByText('On my way')).toHaveLength(1);
  });

  it('sends a direct message to the chosen people only, and labels it', async () => {
    load([{ id: 'msg-2', incidentId: 'inc-1', authorId: 'p-2', text: 'psst', to: ['p-1'], createdAt: 3 }]);
    post.mockResolvedValue({ id: 'msg-3', incidentId: 'inc-1', authorId: 'p-1', text: 'ok', to: ['p-2'], createdAt: 6 });
    render(<ChatPanel incidentId="inc-1" session={session} participants={people} ended={false} />);
    expect(screen.getByTestId(chatMessageTestId('msg-2'))).toHaveAttribute('data-direct', 'true');
    expect(screen.getByTestId(chatMessageTestId('msg-2'))).toHaveTextContent('to you');

    fireEvent.click(screen.getByTestId(`${C.toPrefix}p-2`));
    fireEvent.change(screen.getByTestId(C.input), { target: { value: 'ok' } });
    fireEvent.submit(screen.getByTestId(C.form));
    expect(post.mock.calls[0][2]).toMatchObject({ text: 'ok', to: ['p-2'] });
    expect(screen.queryByTestId(`${C.toPrefix}p-1`)).toBeNull(); // cannot address yourself
  });

  it('shows a failed send with Retry, which re-sends with the same opId', async () => {
    load();
    vi.useFakeTimers();
    post.mockRejectedValue(new ApiError('cannot reach the server', 0, 'network'));
    render(<ChatPanel incidentId="inc-1" session={session} participants={people} ended={false} />);
    fireEvent.change(screen.getByTestId(C.input), { target: { value: 'hello' } });
    fireEvent.click(screen.getByTestId(C.send));
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(screen.getByTestId(C.pending)).toHaveAttribute('data-status', 'sending'); // quietly retrying
    await act(() => vi.advanceTimersByTimeAsync(AUTO_RETRY_DELAYS_MS.reduce((a, b) => a + b, 0) + 10));
    vi.useRealTimers();
    expect(screen.getByTestId(C.pending)).toHaveAttribute('data-status', 'failed');
    expect(screen.getByRole('alert')).toHaveTextContent('cannot reach the server');

    expect(post).toHaveBeenCalledTimes(1 + AUTO_RETRY_DELAYS_MS.length);
    const firstOpId = post.mock.calls[0][2].opId;
    expect(new Set(post.mock.calls.map((c) => c[2].opId))).toEqual(new Set([firstOpId]));
    post.mockReset();
    post.mockResolvedValueOnce({ id: 'msg-4', incidentId: 'inc-1', authorId: 'p-1', text: 'hello', to: 'all', createdAt: 7 });
    fireEvent.click(screen.getByTestId(C.retry));
    await flush();
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0][2].opId).toBe(firstOpId);
    expect(screen.queryByTestId(C.pending)).toHaveAttribute('data-status', 'accepted');
  });

  it('is read-only after the incident ends', () => {
    load();
    render(<ChatPanel incidentId="inc-1" session={session} participants={people} ended />);
    expect(screen.queryByTestId(C.input)).toBeNull();
    expect(screen.getByText(/read-only/)).toBeInTheDocument();
  });
});
