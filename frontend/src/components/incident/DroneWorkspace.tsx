import { Suspense, lazy, useCallback } from 'react';
import { useNow } from '../../hooks/useNow';
import { useLinkState, useTelemetryFeed } from '../../hooks/useTelemetryFeed';
import { useTelemetryStore } from '../../store/telemetry.store';
import { droneFreshness } from '../../telemetry/droneFreshness';
import { FRESHNESS_LABEL } from '../../telemetry/freshness';
import { WORKSPACE_TESTIDS as W } from '../../testids';
import type { DroneLabelState } from '../CesiumMap';
import { VideoTile } from '../VideoTile';
import { DroneDetailPanel } from './DroneDetailPanel';
import { DroneList } from './DroneList';

const CesiumMap = lazy(() => import('../CesiumMap').then((m) => ({ default: m.CesiumMap })));

/**
 * Map + video (centre column) and drone list + details (right column) of the incident
 * workspace. Renders two grid children; the page supplies the left column.
 */
export function DroneWorkspace() {
  useTelemetryFeed(true);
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
            <CesiumMap droneLabelState={labelState} exposeDebug testId={W.map} />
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
