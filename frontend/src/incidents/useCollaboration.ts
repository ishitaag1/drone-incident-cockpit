import { useEffect } from 'react';
import { socketClient } from '../socket/socket-client';
import { useIncidentStore } from './incident.store';
import { useOutbox } from './outbox';
import type { IncidentSession } from './session';

/**
 * Keeps the outbox consistent with the shared incident log:
 * - drops accepted entries once their item is in the incident state (so it renders once);
 * - after the socket reconnects, re-sends retryable failures with their original opIds.
 */
export function useCollaboration(incidentId: string, session: IncidentSession | null): void {
  const markers = useIncidentStore((s) => (s.incidentId === incidentId ? s.state.markers : null));
  const messages = useIncidentStore((s) => (s.incidentId === incidentId ? s.state.messages : null));
  const entries = useOutbox((s) => s.entries);

  useEffect(() => {
    if (!markers || !messages) return;
    const known = new Set<string>([...markers.map((m) => m.id), ...messages.map((m) => m.id)]);
    useOutbox.getState().reconcile(incidentId, known);
  }, [incidentId, markers, messages, entries]);

  useEffect(() => {
    if (!session) return;
    return socketClient.onConnect(() => useOutbox.getState().retryAll({ incidentId, token: session.token }));
  }, [incidentId, session]);

  // Entries belong to one incident and one session; leaving the page discards them.
  useEffect(() => () => useOutbox.getState().clear(), [incidentId]);
}
