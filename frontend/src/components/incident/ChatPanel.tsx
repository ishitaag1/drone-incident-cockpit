import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { ChatMessage, Participant } from '@cockpit/protocol';
import { useIncidentStore } from '../../incidents/incident.store';
import { OUTBOX_LABEL, useOutbox, type OutboxEntry } from '../../incidents/outbox';
import type { IncidentSession } from '../../incidents/session';
import { CHAT_TESTIDS as C, chatMessageTestId } from '../../testids';

const TEXT_MAX = 1000;

function clock(ms: number): string {
  return new Date(ms).toLocaleTimeString();
}

interface Props {
  incidentId: string;
  session: IncidentSession;
  participants: Participant[];
  ended: boolean;
}

/**
 * Incident chat. Messages come from the shared, server-ordered incident log, so everyone sees
 * the same order. Direct messages (B-13) are filtered on the server: a participant who is not
 * a recipient never receives the text. Our own unsent messages are shown from the outbox
 * underneath, with their real state.
 */
export function ChatPanel({ incidentId, session, participants, ended }: Props) {
  const messages = useIncidentStore((s) => (s.incidentId === incidentId ? s.state.messages : []));
  const outbox = useOutbox((s) => s.entries).filter(
    (e): e is Extract<OutboxEntry, { kind: 'message' }> => e.kind === 'message' && e.incidentId === incidentId,
  );
  const submit = useOutbox((s) => s.submit);
  const retry = useOutbox((s) => s.retry);
  const dismiss = useOutbox((s) => s.dismiss);
  const [text, setText] = useState('');
  const [to, setTo] = useState<string[]>([]);
  const listRef = useRef<HTMLOListElement>(null);

  const meId = session.participantId;
  const names = useMemo(() => new Map(participants.map((p) => [p.id, p.name])), [participants]);
  const others = participants.filter((p) => p.id !== meId && p.presence !== 'left');
  const cred = { incidentId, token: session.token };

  // Drop recipients who have left.
  const otherIds = others.map((p) => p.id).join(',');
  useEffect(() => {
    const present = new Set(otherIds.split(','));
    setTo((cur) => (cur.every((id) => present.has(id)) ? cur : cur.filter((id) => present.has(id))));
  }, [otherIds]);

  useEffect(() => {
    listRef.current?.lastElementChild?.scrollIntoView?.({ block: 'nearest' });
  }, [messages.length, outbox.length]);

  const trimmed = text.trim();
  const tooLong = trimmed.length > TEXT_MAX;

  const send = (e?: FormEvent) => {
    e?.preventDefault();
    if (!trimmed || tooLong || ended) return;
    submit(cred, { kind: 'message', body: { text: trimmed, to: to.length > 0 ? to : 'all' } });
    // Clearing at once is also the double-submit guard: a second click finds nothing to send.
    setText('');
  };

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) send(e as unknown as FormEvent);
  };

  const audience = (m: { to: ChatMessage['to'] }) =>
    m.to === 'all' ? null : `to ${m.to.map((id) => (id === meId ? 'you' : names.get(id) ?? id)).join(', ')}`;

  const pendingRows = outbox.filter((e) => !e.resultId || !messages.some((m) => m.id === e.resultId));

  return (
    <section className="panel chat" data-testid={C.panel}>
      <h2 className="panel-title">
        <span>Chat</span>
        <span className="pill">{messages.length}</span>
      </h2>
      <ol className="chat-list" ref={listRef} data-testid={C.list}>
        {messages.length === 0 && pendingRows.length === 0 && (
          <li className="muted small" data-testid={C.empty}>
            No messages yet.
          </li>
        )}
        {messages.map((m) => {
          const direct = audience(m);
          const mine = m.authorId === meId;
          return (
            <li
              key={m.id}
              className={`chat-msg ${mine ? 'mine' : ''} ${direct ? 'direct' : ''}`}
              data-testid={chatMessageTestId(m.id)}
              data-author-id={m.authorId}
              data-direct={direct ? 'true' : 'false'}
              data-status="sent"
            >
              <div className="chat-meta">
                <span className="chat-author">{mine ? 'You' : names.get(m.authorId) ?? m.authorId}</span>
                {direct && <span className="pill pill-direct">{direct}</span>}
                <span className="muted small">{clock(m.createdAt)}</span>
                {mine && (
                  <span className="muted small" title="Stored by the server in the incident log. Read receipts are not supported.">
                    sent
                  </span>
                )}
              </div>
              <div className="chat-text">{m.text}</div>
            </li>
          );
        })}
        {pendingRows.map((e) => (
          <li key={e.opId} className={`chat-msg mine pending status-${e.status}`} data-testid={C.pending} data-status={e.status}>
            <div className="chat-meta">
              <span className="chat-author">You</span>
              {e.body.to && e.body.to !== 'all' && <span className="pill pill-direct">{audience({ to: e.body.to })}</span>}
              <span className="muted small">{OUTBOX_LABEL[e.status]}</span>
            </div>
            <div className="chat-text">{e.body.text}</div>
            {e.status === 'failed' && (
              <div className="form-error small" role="alert">
                {e.error}{' '}
                {e.retryable && (
                  <button className="btn btn-small" data-testid={C.retry} onClick={() => retry(cred, e.opId)}>
                    Retry
                  </button>
                )}{' '}
                <button className="btn btn-ghost btn-small" data-testid={C.dismiss} onClick={() => dismiss(e.opId)}>
                  Discard
                </button>
              </div>
            )}
          </li>
        ))}
      </ol>

      {ended ? (
        <p className="muted small">The incident has ended. Chat is read-only.</p>
      ) : (
        <form className="chat-compose" onSubmit={send} data-testid={C.form}>
          <div className="chat-to" role="group" aria-label="Send to">
            <span className="muted small">To:</span>
            <button
              type="button"
              className={`chip ${to.length === 0 ? 'active' : ''}`}
              aria-pressed={to.length === 0}
              data-testid={C.toAll}
              onClick={() => setTo([])}
            >
              Everyone
            </button>
            {others.map((p) => {
              const on = to.includes(p.id);
              return (
                <button
                  type="button"
                  key={p.id}
                  className={`chip ${on ? 'active' : ''}`}
                  aria-pressed={on}
                  data-testid={`${C.toPrefix}${p.id}`}
                  onClick={() => setTo((cur) => (on ? cur.filter((x) => x !== p.id) : [...cur, p.id]))}
                >
                  {p.name}
                </button>
              );
            })}
          </div>
          <textarea
            data-testid={C.input}
            value={text}
            rows={2}
            placeholder={to.length > 0 ? 'Private message to the selected people' : 'Message everyone in the incident'}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKey}
          />
          <div className="form-actions">
            {tooLong && <span className="field-error">Keep it under {TEXT_MAX} characters.</span>}
            <button className="btn btn-primary btn-small" type="submit" data-testid={C.send} disabled={!trimmed || tooLong}>
              Send
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
