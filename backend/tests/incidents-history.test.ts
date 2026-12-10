import { appendFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import express from 'express';
import { PARTICIPANT_TOKEN_HEADER, compareEvents, eventId, reduceIncidentEvents } from '@cockpit/protocol';
import type { IncidentEvent } from '@cockpit/protocol';
import { FileIncidentLog, MemoryIncidentLog, type IncidentLog, type IncidentLogRecord } from '../src/incidents/log';
import { IncidentError, IncidentStore } from '../src/incidents/store';
import { incidentRouter } from '../src/incidents/router';

const SITE = { latitude: 18.5613, longitude: 73.6944 };

/** A store whose clock and tokens are predictable; `t` keeps counting across "restarts". */
function factory(log: IncidentLog) {
  let t = 1_000;
  let tok = 0;
  return () => new IncidentStore({ log, now: () => (t += 10), newToken: () => `tok-${++tok}` });
}

function errorOf(fn: () => unknown): IncidentError {
  try {
    fn();
  } catch (e) {
    if (e instanceof IncidentError) return e;
    throw e;
  }
  throw new Error('expected an IncidentError');
}

/** Asha starts, Ben joins, a marker, a broadcast and a direct message Ben → Asha. */
function scene(store: IncidentStore) {
  const asha = store.start({ title: 'Warehouse fire', name: 'Asha', location: SITE });
  const ben = store.join('inc-1', { name: 'Ben' });
  store.addMarker('inc-1', asha.participant.id, { location: SITE, label: 'Fire front', opId: 'op-m1' });
  store.postMessage('inc-1', asha.participant.id, { text: 'Stage at the north gate', opId: 'op-c1' });
  store.postMessage('inc-1', ben.participant.id, { text: 'Gas valve open', to: [asha.participant.id], opId: 'op-d1' });
  return { asha, ben };
}

describe('incident history: records', () => {
  it('every event has a stable id, incident id, type, actor, server time and payload', () => {
    const store = factory(new MemoryIncidentLog())();
    const { asha, ben } = scene(store);
    const log = store.events('inc-1', asha.participant.id);

    expect(log.map((e) => [eventId(e), e.type, e.actorId])).toEqual([
      ['inc-1#1', 'incident.started', asha.participant.id],
      ['inc-1#2', 'participant.joined', asha.participant.id],
      ['inc-1#3', 'participant.joined', ben.participant.id],
      ['inc-1#4', 'marker.added', asha.participant.id],
      ['inc-1#5', 'message.posted', asha.participant.id],
      ['inc-1#6', 'message.posted', ben.participant.id],
    ]);
    for (const e of log) {
      expect(e.incidentId).toBe('inc-1');
      expect(typeof e.at).toBe('number');
    }
    // Server time never goes backwards along the sequence.
    expect(log.map((e) => e.at)).toEqual([...log.map((e) => e.at)].sort((a, b) => a - b));
  });

  it('ordering: seq within an incident even when timestamps tie; across incidents at → incident id → seq', () => {
    const store = new IncidentStore({ now: () => 5_000 }); // every event in the same millisecond
    store.start({ title: 'B', name: 'Asha' });
    store.start({ title: 'A', name: 'Ben' });
    store.join('inc-1', { name: 'Cara' });
    const one = store.events('inc-1', 'p-1');
    const two = store.events('inc-2', 'p-2');
    expect(one.map((e) => e.seq)).toEqual([1, 2, 3]);

    const shuffled = [two[1], one[2], one[0], two[0], one[1]];
    expect(shuffled.sort(compareEvents).map(eventId)).toEqual(['inc-1#1', 'inc-1#2', 'inc-1#3', 'inc-2#1', 'inc-2#2']);
  });

  it('a retried marker or message (same opId) is recorded once', () => {
    const store = factory(new MemoryIncidentLog())();
    const { asha } = scene(store);
    const before = store.events('inc-1', asha.participant.id).length;
    const m = store.addMarker('inc-1', asha.participant.id, { location: SITE, label: 'Fire front', opId: 'op-m1' });
    const c = store.postMessage('inc-1', asha.participant.id, { text: 'Stage at the north gate', opId: 'op-c1' });
    expect([m.id, c.id]).toEqual(['m-1', 'msg-1']);
    expect(store.events('inc-1', asha.participant.id)).toHaveLength(before);
  });

  it('a late joiner gets everything before they joined, with others’ direct messages redacted', () => {
    const store = factory(new MemoryIncidentLog())();
    scene(store);
    const cara = store.join('inc-1', { name: 'Cara' });
    const seen = store.events('inc-1', cara.participant.id, 0);

    expect(seen.map((e) => e.seq)).toEqual([1, 2, 3, 4, 5, 6, 7]); // no gaps
    expect(seen[5]).toMatchObject({ seq: 6, type: 'redacted', actorId: null });
    expect(JSON.stringify(seen)).not.toContain('Gas valve');
    expect(cara.snapshot.markers.map((m) => m.label)).toEqual(['Fire front']);
    expect(cara.snapshot.messages.map((m) => m.text)).toEqual(['Stage at the north gate']);
  });

  it('records simulator drone alerts in active incidents only, once per alert', () => {
    const store = factory(new MemoryIncidentLog())();
    scene(store);
    store.start({ title: 'Second', name: 'Dev' });
    store.end('inc-2', 'p-3');
    const alert = { level: 'warning', code: 'battery_low', message: 'Battery at 20%', timestamp: 1_700_000_000_000 };

    expect(store.recordDroneAlert('drone-2', alert)).toBe(1);
    expect(store.recordDroneAlert('drone-2', alert)).toBe(0); // same alert again
    expect(store.recordDroneAlert('drone-2', { level: 'loud', code: 'x', message: 'y' })).toBe(0); // malformed

    const last = store.events('inc-1', 'p-1').at(-1)!;
    expect(last).toMatchObject({ type: 'drone.alert', actorId: null, data: { deviceId: 'drone-2', level: 'warning', code: 'battery_low' } });
    expect(store.events('inc-2', 'p-3').some((e) => e.type === 'drone.alert')).toBe(false);
  });
});

describe('incident history: persistence', () => {
  let dir: string;
  let path: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'incidents-'));
    path = join(dir, 'incidents.jsonl');
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('a restarted store replays the same history, state, tokens and ids', () => {
    const next = factory(new FileIncidentLog(path));
    const first = next();
    const { asha, ben } = scene(first);
    first.leave('inc-1', ben.participant.id);
    first.end('inc-1', asha.participant.id);
    const before = first.events('inc-1', asha.participant.id);

    const second = next(); // same file, as after a backend restart
    expect(second.replay).toEqual({ incidents: 1, events: before.length, skipped: 0 });
    expect(second.events('inc-1', asha.participant.id)).toEqual(before);
    expect(second.snapshot('inc-1', asha.participant.id)).toEqual(first.snapshot('inc-1', asha.participant.id));
    expect(reduceIncidentEvents(before)).toMatchObject({ lastSeq: before.length });

    // Old tokens still work, including for someone who left (review access).
    expect(second.authenticate('inc-1', asha.token)).toBe(asha.participant.id);
    expect(second.authenticate('inc-1', ben.token)).toBe(ben.participant.id);
    // New ids continue after the replayed ones instead of colliding.
    const dev = second.start({ title: 'Next', name: 'Dev' });
    expect([dev.snapshot.incident.id, dev.participant.id]).toEqual(['inc-2', 'p-3']);
  });

  it('a retry that spans a restart is still recorded once', () => {
    const next = factory(new FileIncidentLog(path));
    const first = next();
    const { asha } = scene(first);
    const second = next();
    const again = second.postMessage('inc-1', asha.participant.id, { text: 'Stage at the north gate', opId: 'op-c1' });
    expect(again.id).toBe('msg-1');
    expect(second.events('inc-1', asha.participant.id)).toHaveLength(6);
  });

  it('raw tokens are never written to disk', () => {
    const first = factory(new FileIncidentLog(path))();
    scene(first);
    const text = readFileSync(path, 'utf8');
    expect(text).not.toMatch(/tok-\d/);
    expect(text).toContain('"k":"token"');
  });

  it('a torn last line (crash mid-write) is skipped, everything before it is kept', () => {
    const next = factory(new FileIncidentLog(path));
    scene(next());
    appendFileSync(path, '{"k":"event","e":{"seq":7,"inc');
    const replayed = next();
    expect(replayed.replay).toMatchObject({ events: 6, skipped: 1 });
    expect(replayed.events('inc-1', 'p-1')).toHaveLength(6);
  });

  it('when the write fails, the request fails and nothing changes (no silent loss)', () => {
    const records: IncidentLogRecord[] = [];
    let broken = false;
    const log: IncidentLog = {
      load: () => ({ records: [], skipped: 0 }),
      append: (r) => {
        if (broken) throw new Error('disk full');
        records.push(r);
      },
    };
    const store = factory(log)();
    const { asha } = scene(store);
    broken = true;
    expect(() => store.postMessage('inc-1', asha.participant.id, { text: 'lost?', opId: 'op-x' })).toThrow('disk full');
    expect(store.events('inc-1', asha.participant.id)).toHaveLength(6);
    broken = false;
    const retried = store.postMessage('inc-1', asha.participant.id, { text: 'lost?', opId: 'op-x' });
    expect(retried.text).toBe('lost?');
    expect(store.events('inc-1', asha.participant.id)).toHaveLength(7);
    expect(records.filter((r) => r.k === 'event')).toHaveLength(7);
  });
});

describe('incident history: access over HTTP', () => {
  it('participants (even those who left) can read a closed incident; others cannot', async () => {
    const store = factory(new MemoryIncidentLog())();
    const { asha, ben } = scene(store);
    store.leave('inc-1', ben.participant.id);
    store.end('inc-1', asha.participant.id);
    const outsider = store.start({ title: 'Other', name: 'Dev' });
    const app = express().use(express.json()).use('/api/incidents', incidentRouter(store));

    const benView = await request(app).get('/api/incidents/inc-1/events?after=0').set(PARTICIPANT_TOKEN_HEADER, ben.token);
    expect(benView.status).toBe(200);
    expect((benView.body.events as IncidentEvent[]).map((e) => e.type).at(-1)).toBe('incident.ended');
    expect(JSON.stringify(benView.body)).toContain('Gas valve'); // he sent it

    expect((await request(app).get('/api/incidents/inc-1/events')).status).toBe(401);
    expect((await request(app).get('/api/incidents/inc-1').set(PARTICIPANT_TOKEN_HEADER, outsider.token)).status).toBe(401);
    // Reading is allowed; writing to the closed record is not.
    const write = await request(app).post('/api/incidents/inc-1/messages').set(PARTICIPANT_TOKEN_HEADER, asha.token).send({ text: 'late' });
    expect(write.status).toBe(409);
    expect(errorOf(() => store.addMarker('inc-1', asha.participant.id, { location: SITE })).status).toBe(409);
  });
});
