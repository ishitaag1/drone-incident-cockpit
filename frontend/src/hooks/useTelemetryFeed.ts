import { useEffect, useState } from 'react';
import { DEVICES_TOPIC, SYSTEM_TOPIC } from '@cockpit/protocol';
import type { DeviceInfo, SystemStatusPayload } from '@cockpit/protocol';
import { apiFetch } from '../api/client';
import { config } from '../config';
import { socketClient, type SocketStatus } from '../socket/socket-client';
import { useTelemetryStore } from '../store/telemetry.store';
import type { LinkState } from '../telemetry/freshness';
import { useDeviceSubscriptions } from './useDeviceSubscriptions';

/**
 * Feeds the shared telemetry store from the existing socket protocol, the same topics the
 * cockpit uses (no second telemetry source): `devices`, every device's telemetry topics,
 * and the retained `system` topic for the simulator's connection state.
 *
 * Unlike the cockpit it does not disconnect on unmount: the incident page shares the
 * socket with its incident room.
 */
export function useTelemetryFeed(enabled: boolean): void {
  const devices = useTelemetryStore((s) => s.devices);
  const setDevices = useTelemetryStore((s) => s.setDevices);
  const setSystem = useTelemetryStore((s) => s.setSystem);

  useEffect(() => {
    if (!enabled) return;
    socketClient.ensureConnected(config.apiUrl, config.orgId);
    const offDevices = socketClient.subscribe(DEVICES_TOPIC, (payload) => {
      if (Array.isArray(payload)) setDevices(payload as DeviceInfo[]);
    });
    const offSystem = socketClient.subscribe(SYSTEM_TOPIC, (payload) => {
      const p = payload as Partial<SystemStatusPayload> | null;
      if (p && (p.simulator === 'connected' || p.simulator === 'disconnected')) setSystem(p as SystemStatusPayload);
    });
    let cancelled = false;
    apiFetch<{ devices: DeviceInfo[] }>('/api/devices')
      .then((res) => {
        if (!cancelled && useTelemetryStore.getState().devices.length === 0) setDevices(res.devices);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      offDevices();
      offSystem();
    };
  }, [enabled, setDevices, setSystem]);

  useDeviceSubscriptions(enabled ? devices : NO_DEVICES, config.orgId);
}

const NO_DEVICES: DeviceInfo[] = [];

/** Whether the data path is up: our socket, and the backend's link to the simulator. */
export function useLinkState(): LinkState {
  const [status, setStatus] = useState<SocketStatus>(socketClient.status);
  useEffect(() => socketClient.onStatus(setStatus), []);
  const simulator = useTelemetryStore((s) => s.system?.simulator);
  return { socketConnected: status === 'connected', simulatorConnected: simulator !== 'disconnected' };
}
