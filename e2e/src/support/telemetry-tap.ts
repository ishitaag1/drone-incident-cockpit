import type { BrowserContext, WebSocketRoute } from '@playwright/test';

/**
 * A tap on one person's live connection, at the browser's network boundary.
 *
 * The product's browser talks socket.io to the backend. Playwright's `routeWebSocket` lets
 * the test sit between the two: every frame is forwarded unchanged and recorded, and a test
 * can additionally
 *   - inject a frame the server never sent (an out-of-order, malformed or extended payload), or
 *   - hold back real frames for a topic (so an injected value stays put long enough to observe).
 *
 * This changes nothing in the product; it imitates what a misbehaving network or a changed
 * simulator would deliver. Frame format (socket.io v4 over engine.io v4, verified against the
 * running stack): `42["<org>/<device>/telemetry/<attribute>", <payload>]`.
 *
 * Only frames after the polling→websocket upgrade pass through the tap. The first few retained
 * values arrive over HTTP polling, which is why `ready()` waits for the upgrade.
 */
export interface TapFrame {
  at: number;
  topic: string;
  payload: unknown;
}

const parse = (raw: string | Buffer): { topic: string; payload: unknown } | null => {
  const text = typeof raw === 'string' ? raw : raw.toString('utf8');
  if (!text.startsWith('42[')) return null;
  try {
    const arr = JSON.parse(text.slice(2)) as unknown[];
    return typeof arr[0] === 'string' ? { topic: arr[0], payload: arr[1] } : null;
  } catch {
    return null;
  }
};

export class TelemetryTap {
  readonly frames: TapFrame[] = [];
  dropped = 0;
  injected = 0;
  private client: WebSocketRoute | null = null;
  private upgraded = false;
  private holds: Array<(topic: string) => boolean> = [];
  private waiters: Array<() => void> = [];
  private cutOff = false;

  /** Install on a context before its page opens the product. */
  static async attach(context: BrowserContext): Promise<TelemetryTap> {
    const tap = new TelemetryTap();
    await context.routeWebSocket(/\/socket\.io\//, (ws) => tap.bind(ws));
    return tap;
  }

  private bind(ws: WebSocketRoute): void {
    if (this.cutOff) {
      // Network is "down": refuse the connection outright.
      ws.close({ code: 1006, reason: 'test: network cut' });
      return;
    }
    const server = ws.connectToServer();
    this.client = ws;
    this.upgraded = false;
    ws.onMessage((m) => {
      if (m === '5') this.upgraded = true; // engine.io "upgrade" packet: this socket now carries the traffic
      server.send(m);
      this.notify();
    });
    server.onMessage((m) => {
      const f = parse(m);
      if (f && this.holds.some((h) => h(f.topic))) {
        this.dropped++;
        return;
      }
      if (f) this.frames.push({ at: Date.now(), ...f });
      ws.send(m);
      this.notify();
    });
  }

  private notify(): void {
    const w = this.waiters;
    this.waiters = [];
    for (const fn of w) fn();
  }

  /** Resolve once `check()` is true, re-checking on every frame. Bounded by `timeoutMs`. */
  private until(check: () => boolean, timeoutMs: number, what: string): Promise<void> {
    if (check()) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`telemetry tap: timed out after ${timeoutMs} ms waiting for ${what}`)), timeoutMs);
      const loop = () => {
        if (check()) {
          clearTimeout(timer);
          resolve();
        } else this.waiters.push(loop);
      };
      this.waiters.push(loop);
    });
  }

  /** The websocket is upgraded and carrying telemetry. */
  ready(timeoutMs = 15_000): Promise<void> {
    return this.until(() => this.upgraded && this.frames.length > 0, timeoutMs, 'the websocket upgrade');
  }

  /** Wait for the next real frame on `topic` that arrives after this call. */
  async nextFrame(topic: string, timeoutMs = 10_000): Promise<TapFrame> {
    const from = this.frames.length;
    await this.until(() => this.frames.slice(from).some((f) => f.topic === topic), timeoutMs, `a frame on ${topic}`);
    return this.frames.slice(from).find((f) => f.topic === topic)!;
  }

  latest(topic: string): TapFrame | undefined {
    for (let i = this.frames.length - 1; i >= 0; i--) if (this.frames[i].topic === topic) return this.frames[i];
    return undefined;
  }

  /** Deliver a frame to the browser as if the server had sent it. */
  inject(topic: string, payload: unknown): void {
    if (!this.client || !this.upgraded) throw new Error('telemetry tap: not connected yet (await ready())');
    this.client.send(`42${JSON.stringify([topic, payload])}`);
    this.injected++;
  }

  /**
   * Cut this person's live connection: close the open websocket and refuse new ones until
   * `restore()`. (Browser offline emulation alone leaves an already-open websocket running.)
   * Use together with `context.setOffline(true)` so HTTP polling fallbacks fail too.
   */
  cut(): void {
    this.cutOff = true;
    this.client?.close({ code: 1006, reason: 'test: network cut' });
    this.client = null;
    this.upgraded = false;
  }

  restore(): void {
    this.cutOff = false;
  }

  /** Stop forwarding real frames for matching topics until the returned function is called. */
  hold(topic: string | RegExp): () => void {
    const h = (t: string) => (typeof topic === 'string' ? t === topic : topic.test(t));
    this.holds.push(h);
    return () => {
      this.holds = this.holds.filter((x) => x !== h);
    };
  }
}

export const telemetryTopic = (deviceId: string, attribute: string) => `flytbase/${deviceId}/telemetry/${attribute}`;
