import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io as ioc, type Socket } from 'socket.io-client';
import { SYSTEM_TOPIC } from '@cockpit/protocol';
import type { SystemStatusPayload } from '@cockpit/protocol';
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
  app.httpServer.close();
});

function open(path: string, auth: Record<string, string>): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const s = ioc(`${baseUrl}${path}`, { auth, transports: ['websocket'], reconnection: false });
    sockets.push(s);
    s.on('connect', () => resolve(s));
    s.on('connect_error', reject);
  });
}

function nextSystem(s: Socket, want: SystemStatusPayload['simulator']): Promise<SystemStatusPayload> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`no ${want} status`)), 2000);
    const on = (p: SystemStatusPayload) => {
      if (p.simulator !== want) return;
      clearTimeout(t);
      s.off(SYSTEM_TOPIC, on);
      resolve(p);
    };
    s.on(SYSTEM_TOPIC, on);
  });
}

describe('system topic', () => {
  it('replays the simulator state on subscribe and broadcasts connect / disconnect', async () => {
    const browser = await open('/', { 'org-id': 'flytbase' });
    const first = nextSystem(browser, 'disconnected');
    browser.emit('Subscribe', { topic: SYSTEM_TOPIC });
    expect((await first).simulator).toBe('disconnected');

    const connected = nextSystem(browser, 'connected');
    const sim = await open('/sim', { secret: 's' });
    expect((await connected).since).toBeGreaterThan(0);

    const gone = nextSystem(browser, 'disconnected');
    sim.close();
    expect((await gone).simulator).toBe('disconnected');
  });
});
