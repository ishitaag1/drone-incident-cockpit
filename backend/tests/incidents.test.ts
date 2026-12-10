import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import express from 'express';
import { PARTICIPANT_TOKEN_HEADER, reduceIncidentEvents } from '@cockpit/protocol';
import type { IncidentEvent } from '@cockpit/protocol';
import { IncidentError, IncidentStore } from '../src/incidents/store';
import { incidentRouter } from '../src/incidents/router';
import { createApp } from '../src/app';

const SITE = { latitude: 18.5613, longitude: 73.6944 };

function makeStore() {
  let t = 1_000;
  let tok = 0;
  return new IncidentStore({ now: () => (t += 10), newToken: () => `tok-${++tok}` });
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

describe('IncidentStore', () => {
  let store: IncidentStore;
  beforeEach(() => {
    store = makeStore();
  });

  it('start creates an active incident with its creator as lead and an ordered log', () => {
    const { participant, token, snapshot } = store.start({ title: ' Fire at plant ', name: 'Asha', location: SITE });
    expect(snapshot.incident).toMatchObject({ id: 'inc-1', title: 'Fire at plant', status: 'active', createdBy: participant.id, location: SITE });
    expect(participant).toMatchObject({ id: 'p-1', name: 'Asha', role: 'lead', presence: 'online' });
    expect(token).toBe('tok-1');
    expect(store.events('inc-1', participant.id).map((e) => [e.seq, e.type])).toEqual([
      [1, 'incident.started'],
      [2, 'participant.joined'],
    ]);
    expect(store.list()).toEqual([expect.objectContaining({ id: 'inc-1', status: 'active', participantCount: 1 })]);
  });

  it('join adds a responder once per opId (double-click safe)', () => {
    store.start({ title: 'Fire', name: 'Asha' });
    const a = store.join('inc-1', { name: 'Ben', opId: 'click-1' });
    const b = store.join('inc-1', { name: 'Ben', opId: 'click-1' });
    expect(b).toBe(a);
    const c = store.join('inc-1', { name: 'Ben', opId: 'click-2' });
    expect(c.participant.id).not.toBe(a.participant.id);
    const snap = store.snapshot('inc-1', a.participant.id);
    expect(snap.participants.map((p) => p.name)).toEqual(['Asha', 'Ben', 'Ben']);
    expect(a.participant.role).toBe('responder');
  });

  it('leave marks the participant left, is idempotent, and blocks their writes', () => {
    store.start({ title: 'Fire', name: 'Asha' });
    const { participant } = store.join('inc-1', { name: 'Ben' });
    store.leave('inc-1', participant.id);
    store.leave('inc-1', participant.id);
    const leftEvents = store.events('inc-1', 'p-1').filter((e) => e.type === 'participant.left');
    expect(leftEvents).toHaveLength(1);
    expect(store.list()[0].participantCount).toBe(1);
    expect(errorOf(() => store.addMarker('inc-1', participant.id, { location: SITE })).status).toBe(403);
  });

  it('end closes the incident for everyone and rejects later writes with 409', () => {
    const lead = store.start({ title: 'Fire', name: 'Asha' }).participant;
    const ben = store.join('inc-1', { name: 'Ben' }).participant;
    const ended = store.end('inc-1', ben.id);
    expect(ended).toMatchObject({ status: 'ended', endedBy: ben.id });
    expect(errorOf(() => store.end('inc-1', lead.id)).code).toBe('incident_ended');
    expect(errorOf(() => store.join('inc-1', { name: 'Cara' })).status).toBe(409);
    expect(errorOf(() => store.addMarker('inc-1', lead.id, { location: SITE })).status).toBe(409);
    expect(errorOf(() => store.postMessage('inc-1', lead.id, { text: 'hi' })).status).toBe(409);
  });

  it('markers: validated, attributed, idempotent per author+opId, removable', () => {
    const lead = store.start({ title: 'Fire', name: 'Asha' }).participant;
    expect(errorOf(() => store.addMarker('inc-1', lead.id, {})).status).toBe(400);
    expect(errorOf(() => store.addMarker('inc-1', lead.id, { location: { latitude: 91, longitude: 0 } })).status).toBe(400);
    const m1 = store.addMarker('inc-1', lead.id, { location: SITE, label: 'smoke', opId: 'o1' });
    expect(store.addMarker('inc-1', lead.id, { location: SITE, label: 'smoke', opId: 'o1' })).toBe(m1);
    expect(m1).toMatchObject({ id: 'm-1', authorId: lead.id, label: 'smoke', removedAt: null });
    store.removeMarker('inc-1', lead.id, m1.id);
    expect(store.snapshot('inc-1', lead.id).markers[0].removedAt).not.toBeNull();
    expect(errorOf(() => store.removeMarker('inc-1', lead.id, 'm-99')).status).toBe(404);
  });

  it('direct messages reach only sender and recipients; others see a redacted event with the same seq', () => {
    const asha = store.start({ title: 'Fire', name: 'Asha' }).participant;
    const ben = store.join('inc-1', { name: 'Ben' }).participant;
    const cara = store.join('inc-1', { name: 'Cara' }).participant;
    store.postMessage('inc-1', asha.id, { text: 'all hands' });
    const dm = store.postMessage('inc-1', asha.id, { text: 'secret', to: [ben.id] });
    expect(dm.to).toEqual([ben.id]);

    expect(store.snapshot('inc-1', ben.id).messages.map((m) => m.text)).toEqual(['all hands', 'secret']);
    expect(store.snapshot('inc-1', cara.id).messages.map((m) => m.text)).toEqual(['all hands']);
    const caraEvents = store.events('inc-1', cara.id);
    expect(JSON.stringify(caraEvents)).not.toContain('secret');
    expect(caraEvents.map((e) => e.seq)).toEqual([1, 2, 3, 4, 5, 6]);

    expect(errorOf(() => store.postMessage('inc-1', asha.id, { text: 'x', to: ['p-99'] })).status).toBe(400);
    expect(errorOf(() => store.postMessage('inc-1', asha.id, { text: 'x', to: [asha.id] })).status).toBe(400);
    expect(errorOf(() => store.postMessage('inc-1', asha.id, { text: '   ' })).status).toBe(400);
  });

  it('events(after) returns only newer events, and replaying them equals the snapshot', () => {
    const asha = store.start({ title: 'Fire', name: 'Asha' }).participant;
    store.join('inc-1', { name: 'Ben' });
    const seen = store.events('inc-1', asha.id);
    store.addMarker('inc-1', asha.id, { location: SITE });
    store.postMessage('inc-1', asha.id, { text: 'go' });
    const newer = store.events('inc-1', asha.id, seen.at(-1)!.seq);
    expect(newer.map((e) => e.seq)).toEqual([4, 5]);
    const { lastSeq, ...replayed } = reduceIncidentEvents([...seen, ...newer]);
    const { lastSeq: snapSeq, ...snap } = store.snapshot('inc-1', asha.id);
    expect(lastSeq).toBe(snapSeq);
    expect(replayed).toEqual(snap);
  });

  it('notifies listeners of every appended event in order', () => {
    const seen: IncidentEvent[] = [];
    const off = store.onEvent((e) => seen.push(e));
    store.start({ title: 'Fire', name: 'Asha' });
    store.join('inc-1', { name: 'Ben' });
    off();
    store.join('inc-1', { name: 'Cara' });
    expect(seen.map((e) => e.seq)).toEqual([1, 2, 3]);
  });

  it('rejects bad input with 400 and unknown incidents/tokens with 404/401', () => {
    expect(errorOf(() => store.start({ title: '', name: 'Asha' })).status).toBe(400);
    expect(errorOf(() => store.start({ title: 'x'.repeat(121), name: 'Asha' })).status).toBe(400);
    expect(errorOf(() => store.start({ title: 'Fire', name: 42 })).status).toBe(400);
    expect(errorOf(() => store.join('inc-9', { name: 'Ben' })).status).toBe(404);
    store.start({ title: 'Fire', name: 'Asha' });
    expect(errorOf(() => store.authenticate('inc-1', 'nope')).status).toBe(401);
    expect(errorOf(() => store.authenticate('inc-1', undefined)).status).toBe(401);
    expect(store.authenticate('inc-1', 'tok-1')).toBe('p-1');
  });
});

describe('HTTP /api/incidents', () => {
  const app = express();
  app.use(express.json());
  app.use('/api/incidents', incidentRouter(makeStore()));
  const H = PARTICIPANT_TOKEN_HEADER;

  it('runs start → join → marker → message → events → leave → end over HTTP', async () => {
    const start = await request(app).post('/api/incidents').send({ title: 'Fire', name: 'Asha', opId: 's1' });
    expect(start.status).toBe(201);
    const id = start.body.snapshot.incident.id as string;
    const leadToken = start.body.token as string;

    const again = await request(app).post('/api/incidents').send({ title: 'Fire', name: 'Asha', opId: 's1' });
    expect(again.body.snapshot.incident.id).toBe(id);
    expect((await request(app).get('/api/incidents')).body.incidents).toHaveLength(1);

    const join = await request(app).post(`/api/incidents/${id}/join`).send({ name: 'Ben' });
    expect(join.status).toBe(200);
    const benToken = join.body.token as string;

    const marker = await request(app).post(`/api/incidents/${id}/markers`).set(H, benToken).send({ location: SITE, label: 'smoke' });
    expect(marker.status).toBe(200);
    expect(marker.body.marker.authorId).toBe(join.body.participant.id);

    const msg = await request(app).post(`/api/incidents/${id}/messages`).set(H, leadToken).send({ text: 'roger' });
    expect(msg.body.message.to).toBe('all');

    const events = await request(app).get(`/api/incidents/${id}/events?after=2`).set(H, benToken);
    expect(events.body.events.map((e: IncidentEvent) => e.type)).toEqual(['participant.joined', 'marker.added', 'message.posted']);

    const snap = await request(app).get(`/api/incidents/${id}`).set(H, benToken);
    expect(snap.body.lastSeq).toBe(5);
    expect(snap.body.markers).toHaveLength(1);

    expect((await request(app).post(`/api/incidents/${id}/leave`).set(H, benToken)).body).toEqual({ ok: true });
    const end = await request(app).post(`/api/incidents/${id}/end`).set(H, leadToken);
    expect(end.body.incident.status).toBe('ended');

    const late = await request(app).post(`/api/incidents/${id}/messages`).set(H, leadToken).send({ text: 'too late' });
    expect(late.status).toBe(409);
    expect(late.body.code).toBe('incident_ended');
  });

  it('answers errors as JSON with status and code', async () => {
    expect((await request(app).post('/api/incidents').send({ name: 'Asha' })).body).toMatchObject({ code: 'invalid_input' });
    const noToken = await request(app).get('/api/incidents/inc-1');
    expect(noToken.status).toBe(401);
    expect(noToken.body.code).toBe('unknown_token');
    expect((await request(app).post('/api/incidents/inc-404/join').send({ name: 'Ben' })).status).toBe(404);
    const start = await request(app).post('/api/incidents').send({ title: 'Flood', name: 'Asha' });
    const bad = await request(app).get(`/api/incidents/${start.body.snapshot.incident.id}/events?after=-1`).set(H, start.body.token);
    expect(bad.status).toBe(400);
  });

  it('is mounted in the real app without breaking existing routes', async () => {
    const real = createApp({
      simSharedSecret: 's',
      simUrl: 'http://127.0.0.1:1',
      corsOrigin: ['*'],
      orgId: 'flytbase',
      videoApiUrl: 'http://127.0.0.1:1',
      videoRtspInternal: 'rtsp://localhost:8554',
      videoWhepPublicUrl: 'http://localhost:8889',
      videoSampleFiles: ['/samples/sample-1.mp4'],
    });
    expect((await request(real.app).get('/api/incidents')).body).toEqual({ incidents: [] });
    expect((await request(real.app).get('/api/health')).status).toBe(200);
    real.io.close();
  });
});
