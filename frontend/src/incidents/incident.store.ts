import { create } from 'zustand';
import { applyIncidentEvent, emptyIncidentState, seqStatus } from '@cockpit/protocol';
import type { IncidentEvent, IncidentSnapshot, IncidentState } from '@cockpit/protocol';

export type ReceiveResult = 'applied' | 'duplicate' | 'gap';

export interface IncidentStoreState {
  incidentId: string | null;
  /** The incident's state as of `state.lastSeq`, built with the shared reducer. */
  state: IncidentState;
  /** Replace everything with a server snapshot (join, reload, resync). */
  load: (incidentId: string, snapshot: IncidentSnapshot) => void;
  /**
   * Apply events in seq order. Stops at the first gap and reports it, so the caller can
   * fetch the missing events; duplicates (already applied) are skipped.
   */
  receive: (events: IncidentEvent[]) => ReceiveResult;
  clear: () => void;
}

export const useIncidentStore = create<IncidentStoreState>((set, get) => ({
  incidentId: null,
  state: emptyIncidentState(),

  load(incidentId, snapshot) {
    set({ incidentId, state: { ...snapshot } });
  },

  receive(events) {
    const { incidentId } = get();
    let state = get().state;
    let result: ReceiveResult = 'duplicate';
    for (const ev of [...events].sort((a, b) => a.seq - b.seq)) {
      if (ev.incidentId !== incidentId) continue;
      const status = seqStatus(state, ev);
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
    return result;
  },

  clear() {
    set({ incidentId: null, state: emptyIncidentState() });
  },
}));
