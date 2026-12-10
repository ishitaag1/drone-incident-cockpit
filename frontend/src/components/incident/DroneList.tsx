import { useTelemetryStore } from '../../store/telemetry.store';
import { formatAge } from '../../telemetry/freshness';
import { droneFreshness, isCurrent } from '../../telemetry/droneFreshness';
import { pickNumber, pickString } from '../../telemetry/fields';
import type { LinkState } from '../../telemetry/freshness';
import { WORKSPACE_TESTIDS as W, incidentDroneRowTestId } from '../../testids';
import { FreshnessBadge } from './FreshnessBadge';

/**
 * Drones relevant to the incident. Assumption A5: every incident sees every simulator
 * drone, so this lists all of them. Rows are keyed and selected by the stable drone id.
 */
export function DroneList({ now, link }: { now: number; link: LinkState }) {
  const devices = useTelemetryStore((s) => s.devices);
  const data = useTelemetryStore((s) => s.data);
  const meta = useTelemetryStore((s) => s.meta);
  const selected = useTelemetryStore((s) => s.selectedDeviceId);
  const select = useTelemetryStore((s) => s.select);
  const panTo = useTelemetryStore((s) => s.panTo);
  const drones = devices.filter((d) => d.type === 'drone');

  return (
    <section className="panel">
      <h2 className="panel-title">
        <span>Drones</span>
        <span className="pill">{drones.length}</span>
      </h2>
      <ul className="device-list" data-testid={W.droneList}>
        {drones.map((d) => {
          const f = droneFreshness(meta[d.id], now, link);
          const status = pickString(data[d.id], 'flight_status.flight_status');
          const battery = pickNumber(data[d.id], 'battery.percent');
          const current = isCurrent(f.state);
          return (
            <li
              key={d.id}
              className={`device-row ${selected === d.id ? 'selected' : ''}`}
              data-testid={incidentDroneRowTestId(d.id)}
              data-drone-id={d.id}
              data-freshness={f.state}
              onClick={() => {
                select(d.id);
                panTo(d.id);
              }}
            >
              <div className="device-main">
                <span className="device-name">{d.name}</span>
                <span className="device-sub">
                  {f.age === null ? 'no data yet' : `updated ${formatAge(f.age)}`}
                  {battery !== undefined && <span className={current ? '' : 'value-old'}> · {Math.round(battery)}%</span>}
                </span>
              </div>
              <div className="device-pills">
                {status && <span className={`pill pill-${status} ${current ? '' : 'value-old'}`}>{status}</span>}
                <FreshnessBadge state={f.state} />
              </div>
            </li>
          );
        })}
        {drones.length === 0 && <li className="muted">Waiting for the drone list…</li>}
      </ul>
      <p className="muted small">Assumption A5: every incident sees all simulator drones.</p>
    </section>
  );
}
