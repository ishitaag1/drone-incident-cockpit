import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { INCIDENTS_TOPIC } from '@cockpit/protocol';
import type { IncidentSummary } from '@cockpit/protocol';
import { config } from '../config';
import { incidentApi } from '../incidents/api';
import { useIncidentStore } from '../incidents/incident.store';
import { loadSession, mockedLocation, saveSession } from '../incidents/session';
import { useSubmit } from '../incidents/useSubmit';
import { SocketBadge } from '../components/SocketBadge';
import { socketClient } from '../socket/socket-client';
import { INCIDENT_TESTIDS as T, incidentRowTestId } from '../testids';

const LIMITS = { title: 120, name: 60 };

type ListState = { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'ready'; incidents: IncidentSummary[] };

function since(ms: number): string {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  return `${Math.round(s / 3600)} h ago`;
}

export function IncidentLobbyPage() {
  const navigate = useNavigate();
  const { search } = useLocation();
  const [list, setList] = useState<ListState>({ kind: 'loading' });
  const [title, setTitle] = useState('');
  const [name, setName] = useState('');
  const [touched, setTouched] = useState(false);

  const fetchList = useCallback(() => {
    setList((l) => (l.kind === 'ready' ? l : { kind: 'loading' }));
    incidentApi
      .list()
      .then((incidents) => setList({ kind: 'ready', incidents }))
      .catch((e: Error) => setList({ kind: 'error', message: e.message }));
  }, []);

  // Live list: retained `incidents` topic over the socket, plus one HTTP fetch so the page
  // fills even if the socket is slow or refused.
  useEffect(() => {
    socketClient.ensureConnected(config.apiUrl, config.orgId);
    const off = socketClient.subscribe(INCIDENTS_TOPIC, (payload) => {
      if (Array.isArray(payload)) setList({ kind: 'ready', incidents: payload as IncidentSummary[] });
    });
    fetchList();
    return off;
  }, [fetchList]);

  const start = useSubmit(async (opId: string) => {
    const res = await incidentApi.start({ title: title.trim(), name: name.trim(), location: mockedLocation(search), opId });
    const id = res.snapshot.incident.id;
    saveSession(id, { participantId: res.participant.id, token: res.token });
    useIncidentStore.getState().load(id, res.snapshot);
    navigate(`/incidents/${id}${search}`);
    return res;
  });

  const titleError = !title.trim() ? 'Give the incident a title' : title.trim().length > LIMITS.title ? `At most ${LIMITS.title} characters` : null;
  const nameError = !name.trim() ? 'Enter your name' : name.trim().length > LIMITS.name ? `At most ${LIMITS.name} characters` : null;
  const invalid = !!titleError || !!nameError;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (invalid || start.pending) return;
    start.run().catch(() => undefined);
  };

  const incidents = list.kind === 'ready' ? [...list.incidents].sort((a, b) => b.createdAt - a.createdAt) : [];
  const active = incidents.filter((i) => i.status === 'active');
  const ended = incidents.filter((i) => i.status === 'ended');

  const row = (i: IncidentSummary) => {
    const mine = loadSession(i.id) !== null;
    return (
      <li key={i.id} className="incident-row" data-testid={incidentRowTestId(i.id)} data-status={i.status}>
        <div className="device-main">
          <span className="device-name">{i.title}</span>
          <span className="device-sub">
            {i.id} · started {since(i.createdAt)} · {i.participantCount} {i.participantCount === 1 ? 'person' : 'people'}
          </span>
        </div>
        <span className={`pill pill-incident-${i.status}`}>{i.status}</span>
        <Link className="btn btn-small" to={`/incidents/${i.id}${search}`}>
          {i.status === 'ended' ? 'View' : mine ? 'Open' : 'Join'}
        </Link>
      </li>
    );
  };

  return (
    <div className="incident-shell">
      <header className="cockpit-top">
        <div className="brand">Live Incident Response</div>
        <div className="top-right">
          <SocketBadge />
          <Link className="dashboard-link" to="/">
            ← Cockpit
          </Link>
        </div>
      </header>

      <main className="incident-lobby">
        <section className="panel">
          <h2>Start an incident</h2>
          <form className="form" onSubmit={onSubmit} data-testid={T.startForm} noValidate>
            <label>
              <span>Incident title</span>
              <input
                data-testid={T.startTitle}
                value={title}
                maxLength={LIMITS.title + 20}
                placeholder="e.g. Fire at the north warehouse"
                onChange={(e) => {
                  setTitle(e.target.value);
                  start.resetOp();
                }}
                disabled={start.pending}
              />
              {touched && titleError && <span className="field-error">{titleError}</span>}
            </label>
            <label>
              <span>Your name</span>
              <input
                data-testid={T.startName}
                value={name}
                maxLength={LIMITS.name + 20}
                placeholder="Name shown to others"
                onChange={(e) => {
                  setName(e.target.value);
                  start.resetOp();
                }}
                disabled={start.pending}
              />
              {touched && nameError && <span className="field-error">{nameError}</span>}
            </label>
            <div className="form-actions">
              <button className="btn btn-primary" type="submit" data-testid={T.startSubmit} disabled={start.pending}>
                {start.pending ? 'Starting…' : 'Start incident'}
              </button>
              {start.error && (
                <span className="form-error" data-testid={T.startError} role="alert">
                  {start.error}
                  {start.retryable && (
                    <button type="submit" className="btn btn-small" data-testid={T.startRetry}>
                      Retry
                    </button>
                  )}
                </span>
              )}
            </div>
            <p className="muted small">Simplification: name only, no account. The name is shown to everyone in the incident.</p>
          </form>
        </section>

        <section className="panel">
          <h2>Incidents</h2>
          {list.kind === 'loading' && (
            <p className="muted" data-testid={T.lobbyLoading}>
              Loading incidents…
            </p>
          )}
          {list.kind === 'error' && (
            <p className="form-error" data-testid={T.lobbyError} role="alert">
              Could not load incidents: {list.message}{' '}
              <button className="btn btn-small" onClick={fetchList}>
                Retry
              </button>
            </p>
          )}
          {list.kind === 'ready' && incidents.length === 0 && (
            <p className="muted" data-testid={T.lobbyEmpty}>
              No incidents yet. Start one.
            </p>
          )}
          {list.kind === 'ready' && incidents.length > 0 && (
            <div data-testid={T.lobbyList}>
              {active.length > 0 && <ul className="device-list">{active.map(row)}</ul>}
              {ended.length > 0 && (
                <>
                  <h2 className="subhead">Ended</h2>
                  <ul className="device-list">{ended.map(row)}</ul>
                </>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
