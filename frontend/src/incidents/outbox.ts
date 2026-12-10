import { create } from 'zustand';
import type { AddMarkerRequest, ChatMessage, MapMarker, PostMessageRequest } from '@cockpit/protocol';
import { ApiError } from '../api/client';
import { incidentApi } from './api';
import { newOpId } from './session';

/**
 * Outgoing chat messages and markers that are not yet part of the shared incident log.
 *
 * Receipt model (what the backend actually supports):
 * - `sending`: the request is in flight.
 * - accepted: the server answered with the stored item (it has an id and was appended to the
 *   incident's ordered event log, which every participant in the audience is sent). The entry
 *   is kept as `accepted` only until that item shows up in the local incident state, then it is
 *   dropped, so the item is rendered exactly once, from the log.
 * - `failed`: the server refused it (no retry), or could not be reached even after the quiet
 *   automatic retries (`retryable`: the user can press Retry).
 *
 * There are no per-recipient delivery or read receipts. "Sent" means "stored by the server
 * in the incident log", never "seen by the other person".
 *
 * Every entry keeps one `opId` for its whole life. A retry reuses it and the server replies
 * with the item it stored the first time, so a retry after a lost response cannot duplicate.
 */
export type OutboxStatus = 'sending' | 'accepted' | 'failed';

interface EntryBase {
  opId: string;
  incidentId: string;
  status: OutboxStatus;
  createdAt: number;
  error: string | null;
  retryable: boolean;
  /** Id of the stored item once the server accepted it. */
  resultId: string | null;
}

export type OutboxEntry =
  | (EntryBase & { kind: 'message'; body: PostMessageRequest })
  | (EntryBase & { kind: 'marker'; body: AddMarkerRequest });

type NewEntry = { kind: 'message'; body: PostMessageRequest } | { kind: 'marker'; body: AddMarkerRequest };

interface Credentials {
  incidentId: string;
  token: string;
}

interface OutboxState {
  entries: OutboxEntry[];
  /** Queue and send a new message or marker. Returns its opId. */
  submit: (cred: Credentials, item: NewEntry) => string;
  /** Re-send a failed entry with the same opId. */
  retry: (cred: Credentials, opId: string) => void;
  /** Re-send every retryable failure (after a reconnect). */
  retryAll: (cred: Credentials) => void;
  dismiss: (opId: string) => void;
  /** Drop accepted entries whose item is now in the incident state. */
  reconcile: (incidentId: string, knownIds: ReadonlySet<string>) => void;
  clear: () => void;
}

const inFlight = new Set<string>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();

/**
 * Quiet automatic retries (same opId) after a network failure, before showing "not sent".
 * This also settles the "request arrived, reply lost" case: the retry gets the stored item back.
 */
export const AUTO_RETRY_DELAYS_MS = [1000, 2000, 4000];

function send(entry: OutboxEntry, token: string): Promise<ChatMessage | MapMarker> {
  const body = { ...entry.body, opId: entry.opId };
  return entry.kind === 'message'
    ? incidentApi.postMessage(entry.incidentId, token, body as PostMessageRequest)
    : incidentApi.addMarker(entry.incidentId, token, body as AddMarkerRequest);
}

export const useOutbox = create<OutboxState>((set, get) => {
  const patch = (opId: string, p: Partial<EntryBase>) =>
    set((s) => ({ entries: s.entries.map((e) => (e.opId === opId ? ({ ...e, ...p } as OutboxEntry) : e)) }));

  const run = (cred: Credentials, opId: string, attempt = 0) => {
    const entry = get().entries.find((e) => e.opId === opId);
    if (!entry || entry.incidentId !== cred.incidentId || inFlight.has(opId) || entry.status === 'accepted') return;
    const timer = timers.get(opId);
    if (timer) clearTimeout(timer);
    timers.delete(opId);
    inFlight.add(opId);
    patch(opId, { status: 'sending', error: null, retryable: false });
    send(entry, cred.token)
      .then((item) => patch(opId, { status: 'accepted', resultId: item.id }))
      .catch((e: unknown) => {
        const err = e instanceof ApiError ? e : new ApiError((e as Error).message, 0, 'network');
        const retryable = err.status === 0 || err.status >= 500;
        const delay = AUTO_RETRY_DELAYS_MS[attempt];
        if (retryable && delay !== undefined) {
          // Stay "sending" and try again with the same opId.
          timers.set(
            opId,
            setTimeout(() => {
              timers.delete(opId);
              run(cred, opId, attempt + 1);
            }, delay),
          );
          return;
        }
        patch(opId, { status: 'failed', error: err.message, retryable });
      })
      .finally(() => inFlight.delete(opId));
  };

  return {
    entries: [],

    submit(cred, item) {
      const opId = newOpId();
      const entry = { ...item, opId, incidentId: cred.incidentId, status: 'sending', createdAt: Date.now(), error: null, retryable: false, resultId: null } as OutboxEntry;
      set((s) => ({ entries: [...s.entries, entry] }));
      run(cred, opId);
      return opId;
    },

    retry(cred, opId) {
      // A manual retry gets a fresh set of automatic retries.
      run(cred, opId, 0);
    },

    retryAll(cred) {
      for (const e of get().entries) if (e.incidentId === cred.incidentId && e.status === 'failed' && e.retryable) run(cred, e.opId);
    },

    dismiss(opId) {
      const t = timers.get(opId);
      if (t) clearTimeout(t);
      timers.delete(opId);
      set((s) => ({ entries: s.entries.filter((e) => e.opId !== opId) }));
    },

    reconcile(incidentId, knownIds) {
      const keep = get().entries.filter((e) => !(e.incidentId === incidentId && e.resultId !== null && knownIds.has(e.resultId)));
      if (keep.length !== get().entries.length) set({ entries: keep });
    },

    clear() {
      for (const t of timers.values()) clearTimeout(t);
      timers.clear();
      inFlight.clear();
      set({ entries: [] });
    },
  };
});

/**
 * What the sender sees for an entry. `accepted` means the server stored it; we are only
 * waiting for the live log update (e.g. our own socket is reconnecting), so it says "sent".
 */
export const OUTBOX_LABEL: Record<OutboxStatus, string> = {
  sending: 'sending…',
  accepted: 'sent · syncing',
  failed: 'not sent',
};
