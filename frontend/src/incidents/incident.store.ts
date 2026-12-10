import { create } from 'zustand';
import { defect } from '../defects';
import { applyIncidentEvent, emptyIncidentState, seqStatus } from '@cockpit/protocol';
import type { IncidentEvent, IncidentSnapshot, IncidentState } from '@cockpit/protocol';

export type ReceiveResult = 'applied' | 'duplicate' | 'gap';

export interface IncidentStoreState {
  incidentId: string | null;
  /** The incident's state as of `state.lastSeq`, built with the shared reducer. */
  state: IncidentState;
  /**
   * The incident's event log as this viewer may see it (direct messages to others arrive
   * as `redacted`), in seq order, one entry per seq. Filled from the full history fetch and
   * from every live event, so a late joiner sees what happened before they arrived.
   */
  history: IncidentEvent[];
  /** True once the full history (from seq 1) has been fetched for this incident. */
  historyLoaded: boolean;
  /** Add events to `history` (deduplicated by seq). `complete` marks a fetch from seq 1. */
  mergeHistory: (events: IncidentEvent[], complete?: boolean) => void;
  /** Replace everything with a server snapshot (join, reload, resync). */
  load: (incidentId: string, snapshot: IncidentSnapshot) => void;
  /**
   * Apply events in seq order. Stops at the first gap and reports it, so the caller can
   * fetch the missing events; duplicates (already applied) are skipped.
   */
  receive: (events: IncidentEvent[], opts?: { catchUp?: boolean }) => ReceiveResult;
  clear: () => void;
}

export const useIncidentStore = create<IncidentStoreState>((set, get) => ({
  incidentId: null,
  state: emptyIncidentState(),
  history: [],
  historyLoaded: false,

  load(incidentId, snapshot) {
    // Same incident (reload, resync): keep history, it is keyed by seq and never changes.
    if (get().incidentId === incidentId) set({ state: { ...snapshot } });
    else set({ incidentId, state: { ...snapshot }, history: [], historyLoaded: false });
  },

  mergeHistory(events, complete = false) {
    const { incidentId, history } = get();
    const bySeq = new Map(history.map((e) => [e.seq, e]));
    let changed = false;
    for (const e of events) {
      if (e.incidentId !== incidentId || bySeq.has(e.seq)) continue;
      bySeq.set(e.seq, e);
      changed = true;
    }
    if (changed) set({ history: [...bySeq.values()].sort((a, b) => a.seq - b.seq) });
    if (complete && !get().historyLoaded) set({ historyLoaded: true });
  },

  receive(events, opts) {
    const { incidentId } = get();
    let state = get().state;
    let result: ReceiveResult = 'duplicate';
    for (const ev of [...events].sort((a, b) => a.seq - b.seq)) {
      if (ev.incidentId !== incidentId) continue;
      let status = seqStatus(state, ev);
      // Injected defect D6: a catch-up batch is trusted to be contiguous, so a hole at its
      // start is skipped over instead of being fetched.
      if (status === 'gap' && opts?.catchUp && defect('D6')) {
        state = { ...state, lastSeq: ev.seq - 1 };
        status = 'next';
      }
      if (status === 'gap') {
        result = 'gap';
        break;
      }
      if (status === 'next') {
        state = applyIncidentEvent(state, ev);
        result = 'applied';
      }
    }
    if (state !== get().state) set({ state });
    // Only what has been applied goes into history; events past a gap come back with the fill.
    get().mergeHistory(events.filter((e) => e.seq <= state.lastSeq));
    return result;
  },

  clear() {
    set({ incidentId: null, state: emptyIncidentState(), history: [], historyLoaded: false });
  },
}));
