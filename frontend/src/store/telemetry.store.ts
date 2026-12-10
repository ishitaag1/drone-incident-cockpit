import { create } from 'zustand';
import type {
  AlertPayload,
  AttitudePayload,
  BatteryPayload,
  DeviceInfo,
  DockPayload,
  FlightStatusPayload,
  GlobalPositionPayload,
  HeartbeatPayload,
  SystemStatusPayload,
  TelemetryAttribute,
  VideoPayload,
} from '@cockpit/protocol';
import { sourceTimestampOf } from '../telemetry/timestamps';
import type { Sample } from '../telemetry/freshness';

export interface DeviceData {
  heartbeat?: HeartbeatPayload;
  global_position?: GlobalPositionPayload;
  attitude?: AttitudePayload;
  battery?: BatteryPayload;
  flight_status?: FlightStatusPayload;
  video?: VideoPayload;
  dock?: DockPayload;
}

export interface RigAlert extends AlertPayload {
  id: string;
  deviceId: string;
}

export type TrackPoint = [lon: number, lat: number, asl: number];

const MAX_ALERTS = 20;
const MAX_TRACK = 2000;

let alertSeq = 0;

/** When each attribute last changed, per device. Drives freshness. */
export type DeviceMeta = Partial<Record<string, Sample>>;

export interface TelemetryState {
  devices: DeviceInfo[];
  selectedDeviceId: string | null;
  data: Record<string, DeviceData>;
  /** `meta[deviceId][attribute]`: receive time and source time of the payload in `data`. */
  meta: Record<string, DeviceMeta>;
  /** Payloads dropped because they were older than the one already shown (out-of-order delivery). */
  rejectedOutOfOrder: number;
  /** Backend's view of the simulator connection (retained `system` topic); null until known. */
  system: SystemStatusPayload | null;
  setSystem: (s: SystemStatusPayload) => void;
  track: Record<string, TrackPoint[]>;
  alerts: RigAlert[];
  /** Bumped by panTo(); the map flies to the device when it sees a new seq. */
  panRequest: { deviceId: string; seq: number } | null;
  setDevices: (devices: DeviceInfo[]) => void;
  select: (deviceId: string) => void;
  panTo: (deviceId: string) => void;
  /**
   * Store the latest payload for `data[deviceId][attribute]`. A payload whose source
   * timestamp is older than the one already stored is ignored, so late, reordered
   * messages cannot move a drone backwards. `receivedAt` defaults to now.
   */
  applyPayload: (deviceId: string, attribute: TelemetryAttribute, payload: unknown, receivedAt?: number) => void;
  pushAlert: (deviceId: string, alert: AlertPayload) => void;
  dismissAlert: (id: string) => void;
  reset: () => void;
}

export const useTelemetryStore = create<TelemetryState>((set, get) => ({
  devices: [],
  selectedDeviceId: null,
  panRequest: null,
  data: {},
  meta: {},
  rejectedOutOfOrder: 0,
  system: null,
  track: {},
  alerts: [],

  setSystem(system) {
    set({ system });
  },

  setDevices(devices) {
    const { selectedDeviceId: current, data, meta, track } = get();
    const ids = new Set(devices.map((d) => d.id));
    const stillThere = current !== null && ids.has(current);
    const firstDrone = devices.find((d) => d.type === 'drone')?.id ?? devices[0]?.id ?? null;
    const prune = <T,>(rec: Record<string, T>): Record<string, T> =>
      Object.fromEntries(Object.entries(rec).filter(([id]) => ids.has(id)));
    set({ devices, selectedDeviceId: stillThere ? current : firstDrone, data: prune(data), meta: prune(meta), track: prune(track) });
  },

  select(deviceId) {
    set({ selectedDeviceId: deviceId });
  },

  panTo(deviceId) {
    set({ panRequest: { deviceId, seq: (get().panRequest?.seq ?? 0) + 1 } });
  },

  applyPayload(deviceId, attribute, payload, receivedAt = Date.now()) {
    if (attribute === 'alerts') {
      get().pushAlert(deviceId, payload as AlertPayload);
      return;
    }
    const sourceAt = sourceTimestampOf(payload);
    const prevSourceAt = get().meta[deviceId]?.[attribute]?.sourceAt ?? null;
    if (sourceAt !== null && prevSourceAt !== null && sourceAt < prevSourceAt) {
      set((s) => ({ rejectedOutOfOrder: s.rejectedOutOfOrder + 1 }));
      return;
    }
    set((s) => {
      const next: DeviceData = { ...(s.data[deviceId] ?? {}), [attribute]: payload };
      const patch: Partial<TelemetryState> = {
        data: { ...s.data, [deviceId]: next },
        meta: { ...s.meta, [deviceId]: { ...(s.meta[deviceId] ?? {}), [attribute]: { receivedAt, sourceAt } } },
      };
      if (attribute === 'global_position') {
        const p = (payload as GlobalPositionPayload | undefined)?.position;
        if (!p || typeof p.latitude !== 'number' || typeof p.longitude !== 'number') return patch;
        const prev = s.track[deviceId] ?? [];
        const appended = [...prev, [p.longitude, p.latitude, p.elevation] as TrackPoint];
        patch.track = { ...s.track, [deviceId]: appended.length > MAX_TRACK ? appended.slice(-MAX_TRACK) : appended };
      }
      return patch;
    });
  },

  pushAlert(deviceId, alert) {
    set((s) => {
      const entry: RigAlert = { ...alert, deviceId, id: `a-${++alertSeq}` };
      const alerts = [...s.alerts, entry];
      return { alerts: alerts.length > MAX_ALERTS ? alerts.slice(-MAX_ALERTS) : alerts };
    });
  },

  dismissAlert(id) {
    set((s) => ({ alerts: s.alerts.filter((a) => a.id !== id) }));
  },

  reset() {
    set({ devices: [], selectedDeviceId: null, data: {}, meta: {}, rejectedOutOfOrder: 0, system: null, track: {}, alerts: [], panRequest: null });
  },
}));
