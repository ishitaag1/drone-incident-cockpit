import { Suspense, lazy, useCallback, useMemo } from 'react';
import { useIncidentStore } from '../../incidents/incident.store';
import { useMapUi } from '../../incidents/mapUi';
import { OUTBOX_LABEL, useOutbox } from '../../incidents/outbox';
import { useNow } from '../../hooks/useNow';
import { useLinkState, useTelemetryFeed } from '../../hooks/useTelemetryFeed';
import { useTelemetryStore } from '../../store/telemetry.store';
import { droneFreshness } from '../../telemetry/droneFreshness';
import { FRESHNESS_LABEL } from '../../telemetry/freshness';
import { WORKSPACE_TESTIDS as W } from '../../testids';
import type { DroneLabelState, OverlayMarker } from '../CesiumMap';
import { VideoTile } from '../VideoTile';
import { DroneDetailPanel } from './DroneDetailPanel';
import { DroneList } from './DroneList';

const CesiumMap = lazy(() => import('../CesiumMap').then((m) => ({ default: m.CesiumMap })));

/** Incident markers plus our own not-yet-stored ones, as map overlay points. */
function useOverlayMarkers(incidentId: string, meId: string): OverlayMarker[] {
  const markers = useIncidentStore((s) => (s.incidentId === incidentId ? s.state.markers : null));
  const participants = useIncidentStore((s) => (s.incidentId === incidentId ? s.state.participants : null));
  const entries = useOutbox((s) => s.entries);
  const picked = useMapUi((s) => s.picked);
  return useMemo(() => {
    const names = new Map((participants ?? []).map((p) => [p.id, p.name]));
    const stored = (markers ?? []).filter((m) => m.removedAt === null);
    const out: OverlayMarker[] = stored.map((m) => ({
      id: m.id,
      latitude: m.location.latitude,
      longitude: m.location.longitude,
      label: `${m.label || 'Marker'} · ${m.authorId === meId ? 'you' : names.get(m.authorId) ?? m.authorId}`,
      tone: m.authorId === meId ? 'mine' : 'others',
    }));
    for (const e of entries) {
      if (e.kind !== 'marker' || e.incidentId !== incidentId) continue;
      if (e.resultId && stored.some((m) => m.id === e.resultId)) continue;
      out.push({
        id: `pending:${e.opId}`,
        latitude: e.body.location.latitude,
        longitude: e.body.location.longitude,
        label: `${e.body.label || 'Marker'} · ${OUTBOX_LABEL[e.status]}`,
        tone: e.status === 'failed' ? 'failed' : 'pending',
      });
    }
    if (picked) out.push({ id: 'picked', latitude: picked.latitude, longitude: picked.longitude, label: 'new marker', tone: 'pending' });
    return out;
  }, [markers, participants, entries, picked, incidentId, meId]);
}

/**
 * Map + video (centre column) and drone list + details (right column) of the incident
 * workspace. Renders two grid children; the page supplies the left column.
 */
export function DroneWorkspace({ incidentId, meId, canMark }: { incidentId: string; meId: string; canMark: boolean }) {
  useTelemetryFeed(true);
  const overlayMarkers = useOverlayMarkers(incidentId, meId);
  const placing = useMapUi((s) => s.placing && canMark);
  const pick = useMapUi((s) => s.pick);
  const focus = useMapUi((s) => s.focus);
  const now = useNow(500);
  const link = useLinkState();

  // Map labels read the store directly at draw time, so they age even without re-renders.
  const labelState = useCallback<DroneLabelState>(
    (droneId) => {
      const f = droneFreshness(useTelemetryStore.getState().meta[droneId], Date.now(), link);
      return f.state === 'live' ? null : { suffix: ` · ${FRESHNESS_LABEL[f.state]}`, dim: true };
    },
    [link],
  );

  const warning = !link.socketConnected
    ? 'Connection to the server lost. Values below are the last known, not live. Reconnecting…'
    : !link.simulatorConnected
      ? 'The server has lost the drone simulator. Values below are the last known, not live.'
      : null;

  return (
    <>
      <div className="ws-centre">
        {warning && (
          <div className="link-warning" role="status" data-testid={W.linkWarning}>
            {warning}
          </div>
        )}
        <div className="ws-map">
          <Suspense fallback={<div className="map-loading">Loading map…</div>}>
            <CesiumMap
              droneLabelState={labelState}
              exposeDebug
              testId={W.map}
              overlayMarkers={overlayMarkers}
              onPick={placing ? pick : undefined}
              focus={focus}
            />
          </Suspense>
          <VideoTile detectFrozen />
        </div>
      </div>
      <div className="ws-right">
        <DroneList now={now} link={link} />
        <DroneDetailPanel now={now} link={link} />
      </div>
    </>
  );
}
