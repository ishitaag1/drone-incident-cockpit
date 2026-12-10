import { useTelemetryStore } from '../../store/telemetry.store';
import { droneFreshness, isCurrent } from '../../telemetry/droneFreshness';
import { flatten, formatLeaf, pick } from '../../telemetry/fields';
import { FRESHNESS_LABEL, formatAge, type Freshness, type LinkState } from '../../telemetry/freshness';
import { WORKSPACE_TESTIDS as W, droneFieldTestId } from '../../testids';
import { FreshnessBadge } from './FreshnessBadge';

/**
 * Headline fields, read by path so a renamed or missing field shows "unavailable" instead of
 * breaking the panel. Everything the simulator sends, including fields added later, is also
 * listed under "All fields" (FR-3.3: tolerate added or changed fields).
 */
interface KeyField {
  key: string;
  label: string;
  attribute: string;
  path: string;
  unit?: string;
  digits?: number;
}

const KEY_FIELDS: KeyField[] = [
  { key: 'flight-status', label: 'Flight status', attribute: 'flight_status', path: 'flight_status' },
  { key: 'battery', label: 'Battery', attribute: 'battery', path: 'percent', unit: '%', digits: 0 },
  { key: 'height', label: 'Height above take-off', attribute: 'global_position', path: 'position.height', unit: 'm', digits: 1 },
  { key: 'altitude-asl', label: 'Altitude ASL', attribute: 'global_position', path: 'position.elevation', unit: 'm', digits: 1 },
  { key: 'h-speed', label: 'Horizontal speed', attribute: 'global_position', path: 'speed.horizontal', unit: 'm/s', digits: 1 },
  { key: 'v-speed', label: 'Vertical speed', attribute: 'global_position', path: 'speed.vertical', unit: 'm/s', digits: 1 },
  { key: 'latitude', label: 'Latitude', attribute: 'global_position', path: 'position.latitude', digits: 6 },
  { key: 'longitude', label: 'Longitude', attribute: 'global_position', path: 'position.longitude', digits: 6 },
  { key: 'heading', label: 'Heading', attribute: 'attitude', path: 'yaw', unit: '°', digits: 0 },
];

function formatValue(v: unknown, f: KeyField): string | null {
  if (typeof v === 'number' && Number.isFinite(v)) return `${v.toFixed(f.digits ?? 1)}${f.unit ? ` ${f.unit}` : ''}`;
  if (typeof v === 'string' || typeof v === 'boolean') return String(v);
  return null;
}

/** How a value is shown in a given freshness state: never presented as current when it is not. */
function presentation(value: string | null, state: Freshness): { text: string; note?: string; old: boolean } {
  if (state === 'loading') return { text: 'waiting…', old: true };
  if (value === null) return { text: 'unavailable', old: true };
  if (isCurrent(state)) return { text: value, note: state === 'delayed' ? 'delayed' : undefined, old: false };
  return { text: value, note: `last known · ${FRESHNESS_LABEL[state]}`, old: true };
}

export function DroneDetailPanel({ now, link }: { now: number; link: LinkState }) {
  const selected = useTelemetryStore((s) => s.selectedDeviceId);
  const devices = useTelemetryStore((s) => s.devices);
  const data = useTelemetryStore((s) => (selected ? s.data[selected] : undefined));
  const meta = useTelemetryStore((s) => (selected ? s.meta[selected] : undefined));
  const device = devices.find((d) => d.id === selected && d.type === 'drone');

  if (!device) {
    return (
      <section className="panel" data-testid={W.droneDetail}>
        <h2>Drone details</h2>
        <p className="muted" data-testid={W.droneDetailEmpty}>
          Select a drone in the list or on the map.
        </p>
      </section>
    );
  }

  const f = droneFreshness(meta, now, link);
  const attributes = Object.keys(data ?? {}).sort();

  return (
    <section className="panel drone-detail" data-testid={W.droneDetail} data-drone-id={device.id} data-freshness={f.state}>
      <h2 className="panel-title">
        <span data-testid={W.droneDetailName}>
          {device.name} <span className="muted">({device.id})</span>
        </span>
        <FreshnessBadge state={f.state} testId={W.droneDetailFreshness} />
      </h2>
      <p className="muted small" data-testid={W.droneDetailUpdated}>
        {f.sample
          ? `Last update ${new Date(f.sample.sourceAt ?? f.sample.receivedAt).toLocaleTimeString()} (${formatAge(f.age ?? 0)})`
          : 'No telemetry received yet'}
      </p>
      <dl className="telemetry">
        {KEY_FIELDS.map((k) => {
          const attrState = f.attr(k.attribute);
          const p = presentation(formatValue(pick(data?.[k.attribute as keyof typeof data], k.path), k), attrState);
          return (
            <div key={k.key} className="telemetry-row">
              <dt>{k.label}</dt>
              <dd data-testid={droneFieldTestId(k.key)} data-freshness={attrState} className={p.old ? 'value-old' : undefined}>
                {p.text}
                {p.note && <span className="value-note"> {p.note}</span>}
              </dd>
            </div>
          );
        })}
      </dl>

      <details className="all-fields" data-testid={W.droneAllFields}>
        <summary>All fields from the simulator</summary>
        {attributes.length === 0 && <p className="muted small">Nothing received yet.</p>}
        {attributes.map((attr) => {
          const s = meta?.[attr];
          const state = f.attr(attr);
          return (
            <div key={attr} className="field-group" data-attribute={attr} data-freshness={state}>
              <div className="field-group-head">
                <code>{attr}</code>
                <span className="muted small">{s ? formatAge(now - s.receivedAt) : '—'}</span>
              </div>
              <dl className="telemetry">
                {flatten(data?.[attr as keyof typeof data]).map((leaf) => (
                  <div key={leaf.path} className="telemetry-row">
                    <dt>{leaf.path}</dt>
                    <dd className={isCurrent(state) ? undefined : 'value-old'}>{formatLeaf(leaf)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          );
        })}
      </details>
    </section>
  );
}
