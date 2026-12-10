import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { IncidentSnapshot, IncidentSummary, JoinIncidentResponse } from '@cockpit/protocol';

// Pages must not open a real socket in unit tests.
vi.mock('../socket/socket-client', () => ({
  socketClient: {
    status: 'connected',
    connected: false,
    ensureConnected: vi.fn(),
    subscribe: vi.fn(() => () => undefined),
    on: vi.fn(() => () => undefined),
    onConnect: vi.fn(() => () => undefined),
    onStatus: vi.fn(() => () => undefined),
    send: vi.fn(),
    request: vi.fn(() => Promise.reject(new Error('no socket in tests'))),
  },
}));

// Cesium needs WebGL, which jsdom does not have. The map has its own browser-level checks.
vi.mock('../components/CesiumMap', () => ({ CesiumMap: () => <div data-testid="incident-map" /> }));

import { IncidentLobbyPage } from './IncidentLobbyPage';
import { IncidentPage } from './IncidentPage';
import { INCIDENT_TESTIDS as T } from '../testids';
import { useIncidentStore } from '../incidents/incident.store';

const summary: IncidentSummary = { id: 'inc-1', title: 'Fire', status: 'active', createdAt: Date.now(), endedAt: null, location: null, participantCount: 1 };
const snapshot = (participants: JoinIncidentResponse['participant'][]): IncidentSnapshot => ({
  incident: { id: 'inc-1', title: 'Fire', status: 'active', createdAt: 1, createdBy: 'p-1', endedAt: null, endedBy: null, location: null, droneIds: 'all' },
  participants,
  markers: [],
  messages: [],
  lastSeq: participants.length + 1,
});
const person = (id: string, name: string) => ({
  id,
  incidentId: 'inc-1',
  name,
  role: 'responder' as const,
  location: null,
  joinedAt: 1,
  leftAt: null,
  presence: 'online' as const,
  lastSeenAt: 1,
});

/** fetch mock: GET list answers at once; POSTs wait until `release()` so a double click lands mid-request. */
function mockFetch(postResponse: () => unknown) {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  const posts: Array<{ url: string; body: unknown }> = [];
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
    if (!init?.method || init.method === 'GET') return json(200, { incidents: [summary] });
    posts.push({ url, body: JSON.parse(String(init.body ?? '{}')) });
    await gate;
    return json(200, postResponse());
  });
  vi.stubGlobal('fetch', fetchMock);
  return { posts, release };
}

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/incidents" element={<IncidentLobbyPage />} />
        <Route path="/incidents/:id" element={<IncidentPage />} />
      </Routes>
    </MemoryRouter>,
  );

function cleanupAndReset() {
  cleanup();
  sessionStorage.clear();
  useIncidentStore.getState().clear();
}

beforeEach(() => {
  sessionStorage.clear();
  useIncidentStore.getState().clear();
});
afterEach(() => vi.unstubAllGlobals());

describe('duplicate submissions', () => {
  it('double-clicking Start incident sends exactly one request', async () => {
    const lead = person('p-1', 'Asha');
    const { posts, release } = mockFetch(() => ({ participant: { ...lead, role: 'lead' }, token: 'tok-1', snapshot: snapshot([lead]) }));
    renderAt('/incidents');
    fireEvent.change(screen.getByTestId(T.startTitle), { target: { value: 'Fire' } });
    fireEvent.change(screen.getByTestId(T.startName), { target: { value: 'Asha' } });
    const submit = screen.getByTestId(T.startSubmit);
    fireEvent.click(submit);
    fireEvent.click(submit);
    fireEvent.click(submit);
    await act(async () => release());
    await waitFor(() => expect(sessionStorage.getItem('lir.session.inc-1')).not.toBeNull());
    expect(posts).toHaveLength(1);
  });

  it('double-clicking Join sends one request and adds you once', async () => {
    const asha = person('p-1', 'Asha');
    const ben = person('p-2', 'Ben');
    const { posts, release } = mockFetch(() => ({ participant: ben, token: 'tok-2', snapshot: snapshot([asha, ben]) }));
    renderAt('/incidents/inc-1');
    const nameInput = await screen.findByTestId(T.joinName);
    fireEvent.change(nameInput, { target: { value: 'Ben' } });
    const button = screen.getByTestId(T.joinSubmit);
    fireEvent.click(button);
    fireEvent.click(button);
    expect(button).toBeDisabled();
    await act(async () => release());
    const list = await screen.findByTestId(T.participantList);
    expect(posts).toHaveLength(1);
    expect(posts[0].url).toContain('/api/incidents/inc-1/join');
    const names = [...list.querySelectorAll('.device-name')].map((n) => n.textContent);
    expect(names).toEqual(['Asha', 'Ben (you)']);
  });

  it('a retry after a network failure reuses the same opId', async () => {
    const lead = person('p-1', 'Asha');
    const bodies: Array<{ opId?: string }> = [];
    let attempt = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (!init?.method || init.method === 'GET') return new Response(JSON.stringify({ incidents: [] }), { status: 200 });
        bodies.push(JSON.parse(String(init.body)));
        if (++attempt === 1) throw new TypeError('Failed to fetch');
        return new Response(JSON.stringify({ participant: lead, token: 't', snapshot: snapshot([lead]) }), { status: 200 });
      }),
    );
    renderAt('/incidents');
    fireEvent.change(screen.getByTestId(T.startTitle), { target: { value: 'Fire' } });
    fireEvent.change(screen.getByTestId(T.startName), { target: { value: 'Asha' } });
    fireEvent.click(screen.getByTestId(T.startSubmit));
    fireEvent.click(await screen.findByTestId(T.startRetry));
    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies[0].opId).toBeTruthy();
    expect(bodies[1].opId).toBe(bodies[0].opId);
  });

  it('shows validation instead of sending an empty form', async () => {
    const { posts } = mockFetch(() => ({}));
    renderAt('/incidents');
    fireEvent.click(screen.getByTestId(T.startSubmit));
    expect(await screen.findByText('Give the incident a title')).toBeInTheDocument();
    expect(posts).toHaveLength(0);
  });

  it('after leaving, "Join again" re-checks the status and shows an incident that ended meanwhile', async () => {
    const asha = person('p-1', 'Asha');
    const ben = person('p-2', 'Ben');
    let status: 'active' | 'ended' = 'active';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
        if (init?.method === 'POST') return json({ ok: true });
        if (url.includes('/events')) return json({ events: [] });
        if (url.endsWith('/api/incidents/inc-1')) return json(snapshot([asha, ben]));
        return json({ incidents: [{ ...summary, status, endedAt: status === 'ended' ? 5 : null }] });
      }),
    );
    sessionStorage.setItem('lir.session.inc-1', JSON.stringify({ participantId: 'p-2', token: 'tok-2' }));
    renderAt('/incidents/inc-1');
    fireEvent.click(await screen.findByTestId(T.leave));
    fireEvent.click(await screen.findByTestId(T.rejoin));
    expect(await screen.findByTestId(T.joinForm)).toBeInTheDocument(); // still active: may join again

    // Same flow, but the incident ends while Ben is on the "you left" page (no live updates there).
    cleanupAndReset();
    sessionStorage.setItem('lir.session.inc-1', JSON.stringify({ participantId: 'p-2', token: 'tok-2' }));
    renderAt('/incidents/inc-1');
    fireEvent.click(await screen.findByTestId(T.leave));
    const rejoin = await screen.findByTestId(T.rejoin);
    status = 'ended';
    fireEvent.click(rejoin);
    expect(await screen.findByTestId(T.endedBanner)).toBeInTheDocument();
    expect(screen.queryByTestId(T.joinForm)).toBeNull();
  });

  it('an unknown incident shows not-found', async () => {
    mockFetch(() => ({}));
    renderAt('/incidents/inc-404');
    expect(await screen.findByTestId(T.notFound)).toBeInTheDocument();
  });
});
