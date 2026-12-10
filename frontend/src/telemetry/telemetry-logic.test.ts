import { describe, expect, it } from 'vitest';
import { sourceTimestampOf } from './timestamps';
import { ageOf, deviceSample, freshnessOf, formatAge } from './freshness';
import { droneFreshness, worst } from './droneFreshness';
import { flatten, pick, pickNumber, pickString } from './fields';

const T0 = 1_800_000_000_000; // a plausible epoch-ms "now"
const cfg = { liveMs: 2000, staleMs: 5000 };
const up = { socketConnected: true, simulatorConnected: true };

describe('sourceTimestampOf', () => {
  it('finds epoch-ms timestamp fields without knowing the schema', () => {
    expect(sourceTimestampOf({ position: {}, timestamp: T0 })).toBe(T0);
    expect(sourceTimestampOf({ system_time: T0 - 5, device_heartbeat_timestamp: T0 })).toBe(T0);
    expect(sourceTimestampOf({ sample_time: T0 })).toBe(T0); // a field added later still counts
  });

  it('ignores values that are not epoch milliseconds, and non-objects', () => {
    expect(sourceTimestampOf({ timestamp: 1 })).toBeNull(); // counter
    expect(sourceTimestampOf({ timestamp: T0 / 1000 })).toBeNull(); // seconds
    expect(sourceTimestampOf({ remaining_flight_time: 1200 })).toBeNull(); // a duration, not a moment
    expect(sourceTimestampOf({ uptimestamp: T0 })).toBeNull(); // name must end in a whole word
    expect(sourceTimestampOf({ timestamp: 'x' })).toBeNull();
    expect(sourceTimestampOf(null)).toBeNull();
    expect(sourceTimestampOf([T0])).toBeNull();
  });
});

describe('freshnessOf', () => {
  it('is loading before any data and moves live → delayed → stale as data ages', () => {
    expect(freshnessOf(null, T0, cfg, up)).toBe('loading');
    const s = { receivedAt: T0, sourceAt: null };
    expect(freshnessOf(s, T0 + 2000, cfg, up)).toBe('live');
    expect(freshnessOf(s, T0 + 2001, cfg, up)).toBe('delayed');
    expect(freshnessOf(s, T0 + 5000, cfg, up)).toBe('delayed');
    expect(freshnessOf(s, T0 + 5001, cfg, up)).toBe('stale');
  });

  it('shows late-but-steady data as delayed using the source timestamp', () => {
    // Arrived just now, but produced 3 s ago (socket-delay).
    const s = { receivedAt: T0, sourceAt: T0 - 3000 };
    expect(ageOf(s, T0)).toBe(3000);
    expect(freshnessOf(s, T0, cfg, up)).toBe('delayed');
  });

  it('ignores a source clock far in the future', () => {
    const s = { receivedAt: T0, sourceAt: T0 + 60_000 };
    expect(ageOf(s, T0 + 500)).toBe(500);
  });

  it('is offline when the socket or the simulator link is down, even for fresh data', () => {
    const s = { receivedAt: T0, sourceAt: T0 };
    expect(freshnessOf(s, T0, cfg, { socketConnected: false, simulatorConnected: true })).toBe('offline');
    expect(freshnessOf(s, T0, cfg, { socketConnected: true, simulatorConnected: false })).toBe('offline');
    expect(freshnessOf(null, T0, cfg, { socketConnected: false, simulatorConnected: true })).toBe('loading');
  });

  it('formats ages for people', () => {
    expect(formatAge(300)).toBe('just now');
    expect(formatAge(7_400)).toBe('7s ago');
    expect(formatAge(125_000)).toBe('2m 5s ago');
  });
});

describe('deviceSample and droneFreshness', () => {
  it('prefers timestamped samples, so late delivery is not hidden by an untimed attribute', () => {
    const late = { receivedAt: T0, sourceAt: T0 - 4000 };
    const untimed = { receivedAt: T0, sourceAt: null };
    expect(deviceSample([untimed, late])).toBe(late);
    expect(deviceSample([untimed])).toBe(untimed);
    expect(deviceSample([undefined])).toBeNull();
  });

  it('never rates an attribute better than the drone, and ignores event-only attributes for the drone state', () => {
    const meta = {
      global_position: { receivedAt: T0 - 6000, sourceAt: T0 - 6000 }, // stale
      battery: { receivedAt: T0, sourceAt: null }, // fresh on its own
      video: { receivedAt: T0 - 600_000, sourceAt: null }, // sent only on change
    };
    const f = droneFreshness(meta, T0, up);
    expect(f.state).toBe('stale');
    expect(f.attr('battery')).toBe('stale');
    expect(f.attr('video')).toBe('stale');
    expect(f.attr('never_received')).toBe('loading');
    expect(worst('live', 'delayed')).toBe('delayed');
    expect(worst('offline', 'stale')).toBe('offline');
  });

  it('a drone whose only update is a long-ago video change is not reported live', () => {
    const f = droneFreshness({ video: { receivedAt: T0, sourceAt: null } }, T0, up);
    expect(f.state).toBe('loading');
  });
});

describe('fields (schema tolerance)', () => {
  const payload = { position: { latitude: 1.5, longitude: 2 }, extra: { new_sensor: 42 }, list: [7], flag: true, gone: null };

  it('reads by path and returns undefined for missing or wrongly typed fields', () => {
    expect(pick(payload, 'position.latitude')).toBe(1.5);
    expect(pickNumber(payload, 'position.nope')).toBeUndefined();
    expect(pickNumber({ percent: '50' }, 'percent')).toBeUndefined();
    expect(pickString(undefined, 'a.b')).toBeUndefined();
  });

  it('lists every leaf, including fields the UI does not know about', () => {
    const paths = flatten(payload).map((l) => l.path);
    expect(paths).toEqual(['position.latitude', 'position.longitude', 'extra.new_sensor', 'list.0', 'flag', 'gone']);
  });
});
