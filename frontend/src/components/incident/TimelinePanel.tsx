import { useEffect, useMemo, useState } from 'react';
import type { Participant } from '@cockpit/protocol';
import { ApiError } from '../../api/client';
import { incidentApi } from '../../incidents/api';
import { historyRows } from '../../incidents/history';
import { useIncidentStore } from '../../incidents/incident.store';
import type { IncidentSession } from '../../incidents/session';
import { TIMELINE_TESTIDS as TL, timelineEventTestId } from '../../testids';

interface Props {
  incidentId: string;
  session: IncidentSession;
  participants: Participant[];
}

type Load = { kind: 'loading' } | { kind: 'ready' } | { kind: 'error'; message: string };

/**
 * The incident's history, oldest first, in server sequence order (the one order every
 * participant shares). Fetched in full from seq 1 when the panel opens, so a late joiner
 * sees what happened before they arrived; after that, live events keep it current.
 * It shows only what the server records (see the note), not a complete audit.
 */
export function TimelinePanel({ incidentId, session, participants }: Props) {
  const events = useIncidentStore((s) => (s.incidentId === incidentId ? s.history : []));
  const loaded = useIncidentStore((s) => s.incidentId === incidentId && s.historyLoaded);
  const [load, setLoad] = useState<Load>(loaded ? { kind: 'ready' } : { kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoad({ kind: 'loading' });
    incidentApi
      .events(incidentId, session.token, 0)
      .then((all) => {
        if (cancelled) return;
        useIncidentStore.getState().mergeHistory(all, true);
        setLoad({ kind: 'ready' });
      })
      .catch((e: Error) => {
        if (!cancelled) setLoad({ kind: 'error', message: e instanceof ApiError ? e.message : 'Network error' });
      });
    return () => {
      cancelled = true;
    };
  }, [incidentId, session.token, attempt]);

  const rows = useMemo(() => historyRows(events, participants), [events, participants]);

  return (
    <section className="panel" data-testid={TL.panel}>
      <h2 className="panel-title">
        <span>History</span>
        <span className="pill" data-testid={TL.count}>
          {rows.length}
        </span>
      </h2>
      {load.kind === 'loading' && rows.length === 0 && (
        <p className="muted small" data-testid={TL.loading}>
          Loading history…
        </p>
      )}
      {load.kind === 'error' && (
        <p className="form-error small" data-testid={TL.error} role="alert">
          Could not load earlier history: {load.message}{' '}
          <button className="btn btn-small" data-testid={TL.retry} onClick={() => setAttempt((n) => n + 1)}>
            Retry
          </button>
        </p>
      )}
      {load.kind === 'ready' && rows.length === 0 && (
        <p className="muted small" data-testid={TL.empty}>
          Nothing recorded yet.
        </p>
      )}
      {rows.length > 0 && (
        <ol className="timeline" data-testid={TL.list}>
          {rows.map((r) => (
            <li
              key={r.id}
              className={`timeline-row tone-${r.tone}`}
              data-testid={timelineEventTestId(r.seq)}
              data-event-id={r.id}
              data-type={r.type}
              data-actor-id={r.actorId ?? ''}
              data-at={r.at}
            >
              <span className="timeline-time" title={`${new Date(r.at).toISOString()} · event ${r.id}`}>
                {new Date(r.at).toLocaleTimeString()}
              </span>
              <span className="timeline-text">{r.text}</span>
            </li>
          ))}
        </ol>
      )}
      <p className="muted small" data-testid={TL.scope}>
        Recorded: incident start and end, joins and leaves, markers, messages and drone alerts, in server order. Not recorded:
        telemetry, video, or brief disconnects. Direct messages you were not part of are not shown.
      </p>
    </section>
  );
}
