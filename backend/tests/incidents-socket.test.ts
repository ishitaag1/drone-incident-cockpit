import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { io as ioc, type Socket } from 'socket.io-client';
import { INCIDENTS_TOPIC, INCIDENT_SOCKET_EVENTS, PARTICIPANT_TOKEN_HEADER } from '@cockpit/protocol';
import type { IncidentEvent, IncidentSummary, JoinRoomAck } from '@cockpit/protocol';
import { createApp } from '../src/app';

let app: ReturnType<typeof createApp>;
let baseUrl = '';
const sockets: Socket[] = [];

beforeAll(async () => {
  app = createApp({
    simSharedSecret: 's',
    simUrl: 'http://127.0.0.1:1',
    corsOrigin: ['*'],
    orgId: 'flytbase',
    videoApiUrl: 'http://127.0.0.1:1',
    videoRtspInternal: 'rtsp://localhost:8554',
    videoWhepPublicUrl: 'http://localhost:8889',
    videoSampleFiles: ['/samples/sample-1.mp4'],
  });
  await new Promise<void>((r) => app.httpServer.listen(0, r));
  const addr = app.httpServer.address();
  baseUrl = `http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : 0}`;
});

afterAll(() => {
  for (const s of sockets) s.close();
  app.io.close();
  app.httpServer.close();
});

function connect(): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const s = ioc(baseUrl, { auth: { 'org-id': 'flytbase' }, transports: ['websocket'], reconnection: false });
    sockets.push(s);
    s.on('connect', () => resolve(s));
    s.on('connect_error', reject);
  });
}

const joinRoom = (s: Socket, incidentId: string, token: string, afterSeq = 0) =>
  new Promise<JoinRoomAck>((r) => s.emit(INCIDENT_SOCKET_EVENTS.JOIN_ROOM, { incidentId, token, afterSeq }, r));

/** Collects IncidentEvents on a socket; `until(n)` resolves once n have arrived. */
function recorder(s: Socket) {
  const got: IncidentEvent[] = [];
  const waiters: Array<() => void> = [];
  s.on(INCIDENT_SOCKET_EVENTS.EVENT, (e: IncidentEvent) => {
    got.push(e);
    waiters.splice(0).forEach((w) => w());
  });
  const until = async (n: number, ms = 2000) => {
    const deadline = Date.now() + ms;
    while (got.length < n) {
      if (Date.now() > deadline) throw new Error(`expected ${n} events, got ${got.length}`);
      await new Promise<void>((r) => {
        waiters.push(r);
        setTimeout(r, 50);
      });
    }
    return got;
  };
  return { got, until };
}

const http = () => request(app.app);
const H = PARTICIPANT_TOKEN_HEADER;

describe('incident socket rooms', () => {
  it('rejects a room join with an unknown token or incident', async () => {
    const s = await connect();
    expect(await joinRoom(s, 'inc-404', 'x')).toMatchObject({ ok: false, code: 'unknown_incident' });
    const start = await http().post('/api/incidents').send({ title: 'Fire', name: 'Asha' });
    expect(await joinRoom(s, start.body.snapshot.incident.id, 'wrong')).toMatchObject({ ok: false, code: 'unknown_token' });
  });

  it('replays missed events on join, then pushes new ones in seq order', async () => {
    const start = await http().post('/api/incidents').send({ title: 'Flood', name: 'Asha' });
    const id = start.body.snapshot.incident.id as string;
    const s = await connect();
    const rec = recorder(s);

    const ack = await joinRoom(s, id, start.body.token, 0);
    expect(ack.ok && ack.events.map((e) => e.type)).toEqual(['incident.started', 'participant.joined']);

    await http().post(`/api/incidents/${id}/join`).send({ name: 'Ben' });
    await http().post(`/api/incidents/${id}/join`).send({ name: 'Cara' });
    await http().post(`/api/incidents/${id}/end`).set(H, start.body.token);
    const events = await rec.until(3);
    expect(events.map((e) => [e.seq, e.type])).toEqual([
      [3, 'participant.joined'],
      [4, 'participant.joined'],
      [5, 'incident.ended'],
    ]);
  });

  it('afterSeq returns only what was missed (reconnect catch-up)', async () => {
    const start = await http().post('/api/incidents').send({ title: 'Gas leak', name: 'Asha' });
    const id = start.body.snapshot.incident.id as string;
    const first = await connect();
    await joinRoom(first, id, start.body.token, 0);
    first.close(); // simulate the connection dropping

    await http().post(`/api/incidents/${id}/markers`).set(H, start.body.token).send({ location: { latitude: 18.5, longitude: 73.6 } });
    await http().post(`/api/incidents/${id}/messages`).set(H, start.body.token).send({ text: 'still here' });

    const again = await connect();
    const ack = await joinRoom(again, id, start.body.token, 2);
    expect(ack.ok && ack.events.map((e) => [e.seq, e.type])).toEqual([
      [3, 'marker.added'],
      [4, 'message.posted'],
    ]);
  });

  it('a direct message reaches the recipient and is redacted for others', async () => {
    const start = await http().post('/api/incidents').send({ title: 'Chemical spill', name: 'Asha' });
    const id = start.body.snapshot.incident.id as string;
    const ben = await http().post(`/api/incidents/${id}/join`).send({ name: 'Ben' });
    const cara = await http().post(`/api/incidents/${id}/join`).send({ name: 'Cara' });

    const benSock = await connect();
    const caraSock = await connect();
    const benRec = recorder(benSock);
    const caraRec = recorder(caraSock);
    await joinRoom(benSock, id, ben.body.token, 4);
    await joinRoom(caraSock, id, cara.body.token, 4);

    await http()
      .post(`/api/incidents/${id}/messages`)
      .set(H, start.body.token)
      .send({ text: 'for ben', to: [ben.body.participant.id] });

    const [toBen] = await benRec.until(1);
    const [toCara] = await caraRec.until(1);
    expect(toBen).toMatchObject({ seq: 5, type: 'message.posted' });
    expect(toCara).toEqual({ seq: 5, incidentId: id, at: toBen.at, actorId: null, type: 'redacted', data: {} });
    expect(JSON.stringify(caraRec.got)).not.toContain('for ben');
  });

  it('a retried marker is broadcast once, and never reaches another incident', async () => {
    const a = await http().post('/api/incidents').send({ title: 'Incident A', name: 'Asha' });
    const b = await http().post('/api/incidents').send({ title: 'Incident B', name: 'Dev' });
    const aId = a.body.snapshot.incident.id as string;
    const bId = b.body.snapshot.incident.id as string;
    const aSock = await connect();
    const bSock = await connect();
    const aRec = recorder(aSock);
    const bRec = recorder(bSock);
    await joinRoom(aSock, aId, a.body.token, 2);
    await joinRoom(bSock, bId, b.body.token, 2);

    const body = { location: { latitude: 18.56, longitude: 73.69 }, label: 'smoke', opId: 'retry-me' };
    const first = await http().post(`/api/incidents/${aId}/markers`).set(H, a.body.token).send(body);
    const retry = await http().post(`/api/incidents/${aId}/markers`).set(H, a.body.token).send(body);
    expect(retry.body.marker.id).toBe(first.body.marker.id);
    await http().post(`/api/incidents/${aId}/messages`).set(H, a.body.token).send({ text: 'only for A' });

    const events = await aRec.until(2);
    await new Promise((r) => setTimeout(r, 150)); // give any stray duplicate time to arrive
    expect(aRec.got.map((e) => e.type)).toEqual(['marker.added', 'message.posted']);
    expect(events[0]).toMatchObject({ seq: 3, actorId: a.body.participant.id });
    expect(bRec.got).toEqual([]);
  });

  it('keeps the retained incidents topic up to date for the lobby', async () => {
    const s = await connect();
    const first = new Promise<IncidentSummary[]>((r) => s.once(INCIDENTS_TOPIC, r));
    s.emit('Subscribe', { topic: INCIDENTS_TOPIC });
    const before = await first;

    const next = new Promise<IncidentSummary[]>((r) => s.once(INCIDENTS_TOPIC, r));
    const start = await http().post('/api/incidents').send({ title: 'Lobby check', name: 'Asha' });
    const after = await next;
    expect(after.length).toBe(before.length + 1);
    expect(after.find((i) => i.id === start.body.snapshot.incident.id)).toMatchObject({ status: 'active', participantCount: 1 });
  });

  it('stops sending to a socket after IncidentLeaveRoom', async () => {
    const start = await http().post('/api/incidents').send({ title: 'Leave room', name: 'Asha' });
    const id = start.body.snapshot.incident.id as string;
    const s = await connect();
    const rec = recorder(s);
    await joinRoom(s, id, start.body.token, 2);
    s.emit(INCIDENT_SOCKET_EVENTS.LEAVE_ROOM, { incidentId: id });
    await new Promise((r) => setTimeout(r, 50));
    await http().post(`/api/incidents/${id}/join`).send({ name: 'Ben' });
    await new Promise((r) => setTimeout(r, 150));
    expect(rec.got).toHaveLength(0);
  });
});
