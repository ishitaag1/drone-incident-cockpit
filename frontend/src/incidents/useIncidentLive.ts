import { useEffect, useRef, useState } from 'react';
import { defect } from '../defects';
import { INCIDENT_SOCKET_EVENTS } from '@cockpit/protocol';
import type { IncidentEvent, JoinRoomAck } from '@cockpit/protocol';
import { config } from '../config';
import { socketClient } from '../socket/socket-client';
import { incidentApi } from './api';
import { useIncidentStore } from './incident.store';
import type { IncidentSession } from './session';

export type SyncStatus = 'connecting' | 'live' | 'resyncing' | 'offline';

/**
 * Keeps the incident store live while you are a member.
 *
 * On every socket (re)connect it rejoins the incident room with the last applied seq and
 * applies whatever it missed. Live events are applied strictly in seq order; on a gap it
 * fetches the missing range over HTTP. If the server no longer knows the token (backend
 * restarted, memory wiped) it calls `onSessionLost`.
 */
export function useIncidentLive(incidentId: string, session: IncidentSession | null, onSessionLost: (reason: string) => void): SyncStatus {
  const [status, setStatus] = useState<SyncStatus>('connecting');
  const lost = useRef(onSessionLost);
  lost.current = onSessionLost;

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    let fetching = false;
    const store = useIncidentStore.getState;

    const fillGap = async () => {
      if (fetching || cancelled) return;
      fetching = true;
      setStatus('resyncing');
      try {
        const missing = await incidentApi.events(incidentId, session.token, store().state.lastSeq);
        if (!cancelled) store().receive(missing);
        if (!cancelled) setStatus(socketClient.connected ? 'live' : 'offline');
      } catch {
        if (!cancelled) setStatus('offline');
      } finally {
        fetching = false;
      }
    };

    const joinRoom = async () => {
      if (cancelled) return;
      setStatus('resyncing');
      try {
        const ack = await socketClient.request<JoinRoomAck>(INCIDENT_SOCKET_EVENTS.JOIN_ROOM, {
          incidentId,
          token: session.token,
          // Injected defect D6: off-by-one, asks for events after the next one it expects.
          afterSeq: store().state.lastSeq + (defect('D6') ? 1 : 0),
        });
        if (cancelled) return;
        if (!ack.ok) {
          if (ack.code === 'unknown_token' || ack.code === 'unknown_incident') {
            lost.current('The server no longer knows this session (it may have restarted). Join again.');
          } else {
            setStatus('offline');
          }
          return;
        }
        if (store().receive(ack.events, { catchUp: true }) === 'gap') await fillGap();
        else setStatus('live');
      } catch {
        if (!cancelled) setStatus('offline');
      }
    };

    const offEvent = socketClient.on(INCIDENT_SOCKET_EVENTS.EVENT, (payload) => {
      if (store().receive([payload as IncidentEvent]) === 'gap') void fillGap();
    });
    const offConnect = socketClient.onConnect(() => void joinRoom());
    const offStatus = socketClient.onStatus((s) => {
      if (s !== 'connected') setStatus('offline');
    });

    socketClient.ensureConnected(config.apiUrl, config.orgId);
    if (socketClient.connected) void joinRoom();

    return () => {
      cancelled = true;
      offEvent();
      offConnect();
      offStatus();
      socketClient.send(INCIDENT_SOCKET_EVENTS.LEAVE_ROOM, { incidentId });
    };
  }, [incidentId, session]);

  return session ? status : 'offline';
}
