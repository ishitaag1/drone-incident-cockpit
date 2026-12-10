import { useCallback, useEffect, useReducer, useState, type FormEvent } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import type { IncidentSummary, Participant } from '@cockpit/protocol';
import { ApiError } from '../api/client';
import { SocketBadge } from '../components/SocketBadge';
import { incidentApi } from '../incidents/api';
import { useIncidentStore } from '../incidents/incident.store';
import { nextPhase, type Phase, type PhaseAction } from '../incidents/phase';
import { clearSession, loadSession, mockedLocation, saveSession, type IncidentSession } from '../incidents/session';
import { useIncidentLive } from '../incidents/useIncidentLive';
import { useSubmit } from '../incidents/useSubmit';
import { INCIDENT_TESTIDS as T, WORKSPACE_TESTIDS as W, participantRowTestId } from '../testids';
import { DroneWorkspace } from '../components/incident/DroneWorkspace';
import { ChatPanel } from '../components/incident/ChatPanel';
import { MarkerPanel } from '../components/incident/MarkerPanel';
import { useCollaboration } from '../incidents/useCollaboration';
import { TimelinePanel } from '../components/incident/TimelinePanel';
import { TIMELINE_TESTIDS } from '../testids';
import { defect } from '../defects';

const NAME_MAX = 60;

function reducer(phase: Phase, action: PhaseAction): Phase {
  return nextPhase(phase, action);
}

function clock(ms: number | null | undefined): string {
  return ms ? new Date(ms).toLocaleTimeString() : '—';
}

export function IncidentPage() {
  const { id = '' } = useParams();
  const { search } = useLocation();
  const [phase, dispatch] = useReducer(reducer, { kind: 'loading' } as Phase);
  const [session, setSession] = useState<IncidentSession | null>(() => loadSession(id));
  /** What a non-member knows about the incident (from the public list). */
  const [summary, setSummary] = useState<IncidentSummary | null>(null);
  const [name, setName] = useState('');
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);

  const state = useIncidentStore((s) => (s.incidentId === id ? s.state : null));
  const incident = state?.incident ?? null;
  const ended = incident?.status === 'ended' || summary?.status === 'ended';

  const dropSession = useCallback(
    (notice: string) => {
      clearSession(id);
      setSession(null);
      useIncidentStore.getState().clear();
      dispatch({ type: 'SESSION_LOST', notice });
    },
    [id],
  );

  const inWorkspace = phase.kind === 'joined' || phase.kind === 'leaving' || phase.kind === 'ending';
  useCollaboration(id, inWorkspace ? session : null);

  const sync = useIncidentLive(id, phase.kind === 'joined' || phase.kind === 'leaving' || phase.kind === 'ending' ? session : null, dropSession);

  // ---- initial load: member (token still valid), guest, or unknown incident ----------
  useEffect(() => {
    let cancelled = false;
    const loadGuest = async (notice?: string) => {
      const list = await incidentApi.list();
      if (cancelled) return;
      const found = list.find((i) => i.id === id) ?? null;
      setSummary(found);
      dispatch(found ? { type: 'LOADED_GUEST', notice } : { type: 'NOT_FOUND' });
    };
    (async () => {
      const s = loadSession(id);
      if (s) {
        try {
          const snap = await incidentApi.snapshot(id, s.token);
          if (cancelled) return;
          const me = snap.participants.find((p) => p.id === s.participantId);
          if (me && me.presence !== 'left') {
            useIncidentStore.getState().load(id, snap);
            setSession(s);
            dispatch({ type: 'LOADED_MEMBER' });
            return;
          }
          if (me && snap.incident.status === 'ended') {
            // Took part, left before the end: may review the closed record (read-only).
            useIncidentStore.getState().load(id, snap);
            setSession(s);
            dispatch({ type: 'LOADED_REVIEW' });
            return;
          }
          // Left an incident that is still active: offer to join again. The stored session is
          // kept so this tab can still review the record once the incident has ended.
          setSession(null);
          return await loadGuest('You left this incident. You can join again.');
        } catch (e) {
          if (cancelled) return;
          if (e instanceof ApiError && (e.status === 401 || e.status === 404)) {
            clearSession(id);
            setSession(null);
            if (e.status === 404) return dispatch({ type: 'NOT_FOUND' });
            return await loadGuest('Your earlier session is no longer valid (the server may have restarted). Join again.');
          }
          throw e;
        }
      }
      await loadGuest();
    })().catch((e: Error) => {
      if (!cancelled) dispatch({ type: 'LOAD_FAILED', message: e.message });
    });
    return () => {
      cancelled = true;
    };
  }, [id, loadAttempt]);

  // ---- join -------------------------------------------------------------------------
  const join = useSubmit(async (opId: string) => {
    const res = await incidentApi.join(id, { name: name.trim(), location: mockedLocation(search), opId });
    const s = { participantId: res.participant.id, token: res.token };
    saveSession(id, s);
    useIncidentStore.getState().load(id, res.snapshot);
    setSession(s);
    return res;
  });
  const nameError = !name.trim() ? 'Enter your name' : name.trim().length > NAME_MAX ? `At most ${NAME_MAX} characters` : null;

  const onJoin = (e: FormEvent) => {
    e.preventDefault();
    // Injected defect D1: no double-submit protection; a second click while joining sends again.
    const repeatGuard = !defect('D1');
    if (nameError || (repeatGuard && (join.pending || phase.kind !== 'join'))) return;
    if (!repeatGuard && phase.kind !== 'join' && phase.kind !== 'joining') return;
    dispatch({ type: 'JOIN_START' });
    join
      .run()
      // `undefined` = a repeat click while the first request is still running: ignore it,
      // the first request will move the phase on.
      .then((res) => res && dispatch({ type: 'JOIN_OK' }))
      .catch((err: ApiError) => {
        dispatch({ type: 'JOIN_FAILED' });
        if (err.status === 409) setSummary((s) => (s ? { ...s, status: 'ended' } : s));
      });
  };

  // ---- leave / end ------------------------------------------------------------------
  const runAction = async (start: PhaseAction, ok: PhaseAction, failed: PhaseAction, call: (s: IncidentSession) => Promise<unknown>) => {
    if (!session || phase.kind !== 'joined') return;
    setActionError(null);
    dispatch(start);
    try {
      await call(session);
      dispatch(ok);
    } catch (e) {
      const err = e as ApiError;
      if (err.status === 401) return dropSession('Your session is no longer valid. Join again.');
      // 409: already ended by someone else; the live event will show it.
      dispatch(err.status === 409 ? ok : failed);
      if (err.status !== 409) setActionError(err.message);
    }
  };

  const onLeave = () =>
    runAction({ type: 'LEAVE_START' }, { type: 'LEAVE_OK' }, { type: 'LEAVE_FAILED' }, async (s) => {
      await incidentApi.leave(id, s.token).catch((e: ApiError) => {
        if (e.status !== 409) throw e;
      });
      // Keep the stored session (not the live one): it lets this tab review the record after the end.
      setSession(null);
    });

  const onEnd = () => {
    setConfirmEnd(false);
    void runAction({ type: 'END_START' }, { type: 'END_DONE' }, { type: 'END_DONE' }, async (s) => {
      const updated = await incidentApi.end(id, s.token);
      // Show the result immediately; the matching live event is then a harmless duplicate.
      useIncidentStore.getState().receive((await incidentApi.events(id, s.token, useIncidentStore.getState().state.lastSeq)));
      return updated;
    });
  };

  // ---- render -----------------------------------------------------------------------
  const showWorkspace = inWorkspace || phase.kind === 'review';
  const title = incident?.title ?? summary?.title ?? id;
  const status = incident?.status ?? summary?.status;
  const participants = state?.participants ?? [];
  const present = participants.filter((p) => p.presence !== 'left');
  const gone = participants.filter((p) => p.presence === 'left');
  const me = participants.find((p) => p.id === session?.participantId);

  const personRow = (p: Participant) => (
    <li key={p.id} className={`participant-row presence-${p.presence}`} data-testid={participantRowTestId(p.id)} data-presence={p.presence}>
      <div className="device-main">
        <span className="device-name">
          {p.name}
          {p.id === me?.id && <span className="muted"> (you)</span>}
        </span>
        <span className="device-sub">
          {p.role} · joined {clock(p.joinedAt)}
          {p.leftAt ? ` · left ${clock(p.leftAt)}` : ''}
        </span>
      </div>
      <span className={`pill pill-presence-${p.presence}`}>{p.presence}</span>
    </li>
  );

  return (
    <div className="incident-shell">
      <header className="cockpit-top">
        <div className="brand">
          <Link to={`/incidents${search}`} className="crumb">
            Incidents
          </Link>{' '}
          / <span data-testid={T.title}>{title}</span>{' '}
          {status && (
            <span className={`pill pill-incident-${status}`} data-testid={T.status}>
              {status}
            </span>
          )}
        </div>
        <div className="top-right">
          {phase.kind === 'joined' && (
            <span className={`badge badge-sync-${sync}`} data-testid={T.syncStatus} title="Incident updates">
              updates {sync}
            </span>
          )}
          <SocketBadge />
          <Link className="dashboard-link" to="/">
            Cockpit
          </Link>
        </div>
      </header>

      <main className={`incident-main ${showWorkspace && incident ? 'incident-main-ws' : ''}`}>
        {phase.kind === 'loading' && (
          <p className="muted" data-testid={T.pageLoading}>
            Loading incident…
          </p>
        )}

        {phase.kind === 'not_found' && (
          <section className="panel" data-testid={T.notFound}>
            <h2>Incident not found</h2>
            <p>There is no incident <code>{id}</code>. It may have been lost when the server restarted.</p>
            <Link to={`/incidents${search}`}>Back to incidents</Link>
          </section>
        )}

        {phase.kind === 'load_error' && (
          <section className="panel" data-testid={T.loadError} role="alert">
            <h2>Could not load the incident</h2>
            <p className="form-error">{phase.message}</p>
            <button
              className="btn btn-small"
              onClick={() => {
                dispatch({ type: 'RETRY_LOAD' });
                setLoadAttempt((n) => n + 1);
              }}
            >
              Retry
            </button>
          </section>
        )}

        {(phase.kind === 'join' || phase.kind === 'joining') && (
          <section className="panel narrow">
            <h2>{ended ? 'This incident has ended' : `Join “${title}”`}</h2>
            {phase.kind === 'join' && phase.notice && (
              <p className="notice" data-testid={T.notice}>
                {phase.notice}
              </p>
            )}
            {ended ? (
              <p className="muted" data-testid={T.endedBanner}>
                It ended at {clock(summary?.endedAt)}. It can no longer be joined.
              </p>
            ) : (
              <form className="form" onSubmit={onJoin} data-testid={T.joinForm} noValidate>
                <label>
                  <span>Your name</span>
                  <input
                    data-testid={T.joinName}
                    value={name}
                    maxLength={NAME_MAX + 20}
                    placeholder="Name shown to others"
                    onChange={(e) => {
                      setName(e.target.value);
                      join.resetOp();
                    }}
                    disabled={phase.kind === 'joining'}
                  />
                  {name.length > 0 && nameError && <span className="field-error">{nameError}</span>}
                </label>
                <div className="form-actions">
                  <button className="btn btn-primary" type="submit" data-testid={T.joinSubmit} disabled={(phase.kind === 'joining' && !defect('D1')) || !!nameError}>
                    {phase.kind === 'joining' ? 'Joining…' : 'Join incident'}
                  </button>
                  {join.error && (
                    <span className="form-error" data-testid={T.joinError} role="alert">
                      {join.error}
                      {join.retryable && (
                        <button type="submit" className="btn btn-small" data-testid={T.joinRetry}>
                          Retry
                        </button>
                      )}
                    </span>
                  )}
                </div>
              </form>
            )}
          </section>
        )}

        {phase.kind === 'left' && (
          <section className="panel narrow" data-testid={T.leftPanel}>
            <h2>You left “{title}”</h2>
            <p className="muted">Others can still see that you took part.</p>
            <div className="form-actions">
              {!ended && (
                <button
                  className="btn"
                  data-testid={T.rejoin}
                  onClick={() => {
                    dispatch({ type: 'REJOIN' });
                    // This page gets no live updates after leaving: re-check the status, so an
                    // incident that ended meanwhile shows "ended" instead of a join form.
                    incidentApi
                      .list()
                      .then((list) => setSummary(list.find((i) => i.id === id) ?? null))
                      .catch(() => undefined);
                  }}
                >
                  Join again
                </button>
              )}
              <Link to={`/incidents${search}`}>Back to incidents</Link>
            </div>
          </section>
        )}

        {showWorkspace && incident && (
          <div className="incident-workspace" data-testid={W.workspace}>
            <div className="ws-left">
            <section className="panel">
              <h2>Incident</h2>
              {phase.kind === 'review' && (
                <p className="notice" data-testid={TIMELINE_TESTIDS.reviewBanner}>
                  Review: you left at {clock(me?.leftAt)}. This is the record as you are allowed to see it.
                </p>
              )}
              {ended && (
                <p className="notice" data-testid={T.endedBanner}>
                  Ended at {clock(incident.endedAt)} by {participants.find((p) => p.id === incident.endedBy)?.name ?? incident.endedBy}. Read-only.
                </p>
              )}
              <dl className="facts">
                <dt>ID</dt>
                <dd>{incident.id}</dd>
                <dt>Started</dt>
                <dd>
                  {clock(incident.createdAt)} by {participants.find((p) => p.id === incident.createdBy)?.name ?? incident.createdBy}
                </dd>
                <dt>You</dt>
                <dd data-testid={T.me}>{me ? `${me.name} (${me.role})` : '—'}</dd>
              </dl>
              {!ended && (
                <div className="form-actions">
                  <button className="btn" data-testid={T.leave} onClick={() => void onLeave()} disabled={phase.kind !== 'joined'}>
                    {phase.kind === 'leaving' ? 'Leaving…' : 'Leave'}
                  </button>
                  {!confirmEnd ? (
                    <button className="btn btn-danger" data-testid={T.end} onClick={() => setConfirmEnd(true)} disabled={phase.kind !== 'joined'}>
                      {phase.kind === 'ending' ? 'Ending…' : 'End incident'}
                    </button>
                  ) : (
                    <>
                      <button className="btn btn-danger" data-testid={T.endConfirm} onClick={onEnd} disabled={phase.kind !== 'joined'}>
                        Confirm end for everyone
                      </button>
                      <button className="btn btn-ghost" data-testid={T.endCancel} onClick={() => setConfirmEnd(false)}>
                        Cancel
                      </button>
                    </>
                  )}
                </div>
              )}
              {actionError && (
                <p className="form-error" data-testid={T.actionError} role="alert">
                  {actionError}
                </p>
              )}
              <p className="muted small">Simplification: any participant may end the incident (no roles yet).</p>
            </section>

            <section className="panel">
              <h2 className="panel-title">
                <span>Participants</span>
                <span className="pill" data-testid={T.participantCount}>
                  {present.length} present
                </span>
              </h2>
              <ul className="device-list" data-testid={T.participantList}>
                {present.map(personRow)}
              </ul>
              {gone.length > 0 && (
                <>
                  <h2 className="subhead">Left</h2>
                  <ul className="device-list">{gone.map(personRow)}</ul>
                </>
              )}
            </section>
            {session && (
              <>
                <MarkerPanel incidentId={id} session={session} participants={participants} ended={ended} />
                <ChatPanel incidentId={id} session={session} participants={participants} ended={ended} />
                <TimelinePanel incidentId={id} session={session} participants={participants} />
              </>
            )}
            </div>
            <DroneWorkspace incidentId={id} meId={session?.participantId ?? ''} canMark={!ended && phase.kind === 'joined'} />
          </div>
        )}
      </main>
    </div>
  );
}
