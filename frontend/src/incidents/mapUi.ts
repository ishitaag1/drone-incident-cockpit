import { create } from 'zustand';
import type { LatLon } from '@cockpit/protocol';

/** Local (not shared) map interaction state for the incident page. */
interface MapUiState {
  /** True while the next map click picks a marker location. */
  placing: boolean;
  /** Location picked on the map, waiting for a label and Send. */
  picked: LatLon | null;
  /** Bumped to fly the map to a point (e.g. a marker clicked in the list). */
  focus: (LatLon & { seq: number }) | null;
  startPlacing: () => void;
  cancelPlacing: () => void;
  pick: (p: LatLon) => void;
  focusOn: (p: LatLon) => void;
}

export const useMapUi = create<MapUiState>((set, get) => ({
  placing: false,
  picked: null,
  focus: null,
  startPlacing: () => set({ placing: true, picked: null }),
  cancelPlacing: () => set({ placing: false, picked: null }),
  pick: (p) => set({ placing: false, picked: p }),
  focusOn: (p) => set({ focus: { ...p, seq: (get().focus?.seq ?? 0) + 1 } }),
}));
