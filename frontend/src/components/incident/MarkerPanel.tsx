import { useMemo, useState, type FormEvent } from 'react';
import type { Participant } from '@cockpit/protocol';
import { useIncidentStore } from '../../incidents/incident.store';
import { useMapUi } from '../../incidents/mapUi';
import { OUTBOX_LABEL, useOutbox, type OutboxEntry } from '../../incidents/outbox';
import type { IncidentSession } from '../../incidents/session';
import { MARKER_TESTIDS as M, markerRowTestId } from '../../testids';

const LABEL_MAX = 60;

const fmt = (n: number) => n.toFixed(5);

interface Props {
  incidentId: string;
  session: IncidentSession;
  participants: Participant[];
  ended: boolean;
}

/**
 * "Look here" markers (B-11). Placing: press "Mark a spot", click the map, optionally name it,
 * press Send. The marker joins the shared, ordered incident log and appears for everyone at
 * the same coordinates, credited to its author. Clicking a marker in the list flies the map there.
 */
export function MarkerPanel({ incidentId, session, participants, ended }: Props) {
  const markers = useIncidentStore((s) => (s.incidentId === incidentId ? s.state.markers : []));
  const outbox = useOutbox((s) => s.entries).filter(
    (e): e is Extract<OutboxEntry, { kind: 'marker' }> => e.kind === 'marker' && e.incidentId === incidentId,
  );
  const { submit, retry, dismiss } = useOutbox.getState();
  const { placing, picked, startPlacing, cancelPlacing, focusOn } = useMapUi();
  const [label, setLabel] = useState('');
  const names = useMemo(() => new Map(participants.map((p) => [p.id, p.name])), [participants]);
  const cred = { incidentId, token: session.token };
  const visible = markers.filter((m) => m.removedAt === null);
  const pending = outbox.filter((e) => !e.resultId || !markers.some((m) => m.id === e.resultId));

  const send = (e: FormEvent) => {
    e.preventDefault();
    if (!picked || ended || label.trim().length > LABEL_MAX) return;
    submit(cred, { kind: 'marker', body: { location: picked, label: label.trim() || undefined } });
    // Clearing the pick at once is the double-submit guard.
    cancelPlacing();
    setLabel('');
  };

  return (
    <section className="panel" data-testid={M.panel}>
      <h2 className="panel-title">
        <span>Markers</span>
        <span className="pill">{visible.length}</span>
      </h2>

      {!ended && !placing && !picked && (
        <button className="btn btn-small" data-testid={M.place} onClick={startPlacing}>
          Mark a spot on the map
        </button>
      )}
      {placing && (
        <p className="notice small" data-testid={M.placingHint}>
          Click the map where you want everyone to look.{' '}
          <button className="btn btn-ghost btn-small" data-testid={M.cancel} onClick={cancelPlacing}>
            Cancel
          </button>
        </p>
      )}
      {picked && (
        <form className="form" onSubmit={send} data-testid={M.form}>
          <span className="muted small">
            At {fmt(picked.latitude)}, {fmt(picked.longitude)}
          </span>
          <input
            data-testid={M.label}
            value={label}
            placeholder="Label (optional), e.g. Fire front"
            maxLength={LABEL_MAX + 20}
            onChange={(e) => setLabel(e.target.value)}
            autoFocus
          />
          {label.trim().length > LABEL_MAX && <span className="field-error">Keep it under {LABEL_MAX} characters.</span>}
          <div className="form-actions">
            <button className="btn btn-primary btn-small" type="submit" data-testid={M.send} disabled={label.trim().length > LABEL_MAX}>
              Send marker
            </button>
            <button className="btn btn-ghost btn-small" type="button" data-testid={M.cancel} onClick={cancelPlacing}>
              Cancel
            </button>
          </div>
        </form>
      )}

      <ul className="device-list marker-list" data-testid={M.list}>
        {visible.length === 0 && pending.length === 0 && (
          <li className="muted small" data-testid={M.empty}>
            No markers yet.
          </li>
        )}
        {visible.map((m) => (
          <li
            key={m.id}
            className="device-row"
            data-testid={markerRowTestId(m.id)}
            data-author-id={m.authorId}
            data-lat={m.location.latitude}
            data-lon={m.location.longitude}
            data-status="sent"
            onClick={() => focusOn(m.location)}
            title="Show on map"
          >
            <div className="device-main">
              <span className="device-name">{m.label || 'Marker'}</span>
              <span className="device-sub">
                {m.authorId === session.participantId ? 'You' : names.get(m.authorId) ?? m.authorId} ·{' '}
                {new Date(m.createdAt).toLocaleTimeString()} · {fmt(m.location.latitude)}, {fmt(m.location.longitude)}
              </span>
            </div>
          </li>
        ))}
        {pending.map((e) => (
          <li key={e.opId} className={`device-row pending status-${e.status}`} data-testid={M.pending} data-status={e.status}>
            <div className="device-main">
              <span className="device-name">{e.body.label || 'Marker'}</span>
              <span className="device-sub">{OUTBOX_LABEL[e.status]}</span>
              {e.status === 'failed' && (
                <span className="form-error small" role="alert">
                  {e.error}{' '}
                  {e.retryable && (
                    <button className="btn btn-small" data-testid={M.retry} onClick={() => retry(cred, e.opId)}>
                      Retry
                    </button>
                  )}{' '}
                  <button className="btn btn-ghost btn-small" data-testid={M.dismiss} onClick={() => dismiss(e.opId)}>
                    Discard
                  </button>
                </span>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
