import { io, type Socket } from 'socket.io-client';
import { CLIENT_EVENTS } from '@cockpit/protocol';

export type SocketStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

type Handler = (payload: unknown) => void;

const SERVER_KICK_RETRY_MS = 1000;
const REJECTED_RETRY_MS = 2000;

export class SocketClient {
  status: SocketStatus = 'disconnected';

  private socket: Socket | null = null;
  private handlers = new Map<string, Set<Handler>>();
  /** Plain server events (not topics): no Subscribe is sent for these. */
  private eventHandlers = new Map<string, Set<Handler>>();
  private connectListeners = new Set<() => void>();
  private statusListeners = new Set<(s: SocketStatus) => void>();
  private target: { url: string; orgId: string } | null = null;

  /** Connects unless already connected (or connecting) to the same server. */
  ensureConnected(url: string, orgId: string): void {
    if (this.socket && this.target?.url === url && this.target.orgId === orgId) return;
    this.connect(url, orgId);
  }

  connect(url: string, orgId: string): void {
    if (this.socket) this.disconnect();
    this.target = { url, orgId };
    this.setStatus('connecting');
    const socket = io(url, {
      auth: { 'org-id': orgId },
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });
    this.socket = socket;

    socket.on('connect', () => {
      this.setStatus('connected');
      for (const topic of this.handlers.keys()) {
        socket.emit(CLIENT_EVENTS.SUBSCRIBE, { topic });
      }
      for (const cb of this.connectListeners) cb();
    });

    socket.on('connect_error', () => {
      this.setStatus('reconnecting');
      // A middleware rejection (server refusing connections) leaves the socket inactive:
      // socket.io will not retry by itself, so we re-kick it after a pause.
      if (!socket.active) {
        setTimeout(() => {
          if (this.socket === socket && !socket.connected) socket.connect();
        }, REJECTED_RETRY_MS);
      }
    });

    socket.on('disconnect', (reason: string) => {
      if (reason === 'io client disconnect') {
        this.setStatus('disconnected');
        return;
      }
      this.setStatus('reconnecting');
      // socket.io does not auto-reconnect after a server-side disconnect; we do.
      if (reason === 'io server disconnect') {
        setTimeout(() => {
          if (this.socket === socket) socket.connect();
        }, SERVER_KICK_RETRY_MS);
      }
    });

    socket.io.on('reconnect_failed', () => this.setStatus('disconnected'));

    socket.onAny((event: string, payload: unknown) => {
      for (const h of this.handlers.get(event) ?? []) h(payload);
      for (const h of this.eventHandlers.get(event) ?? []) h(payload);
    });
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
    this.target = null;
    this.setStatus('disconnected');
  }

  /** Listen to a plain server event (no Subscribe). Survives reconnects. */
  on(event: string, handler: Handler): () => void {
    let set = this.eventHandlers.get(event);
    if (!set) this.eventHandlers.set(event, (set = new Set()));
    set.add(handler);
    return () => {
      set.delete(handler);
      if (set.size === 0) this.eventHandlers.delete(event);
    };
  }

  /**
   * Called after every successful (re)connect, after topic subscriptions are re-sent.
   * Use it to re-establish server-side state such as incident rooms.
   */
  onConnect(cb: () => void): () => void {
    this.connectListeners.add(cb);
    return () => {
      this.connectListeners.delete(cb);
    };
  }

  get connected(): boolean {
    return this.socket?.connected ?? false;
  }

  /** Fire-and-forget emit; dropped when not connected. */
  send(event: string, payload: unknown): void {
    if (this.socket?.connected) this.socket.emit(event, payload);
  }

  /** Emit and wait for the server's ack; rejects when not connected or after `timeoutMs`. */
  request<T>(event: string, payload: unknown, timeoutMs = 5000): Promise<T> {
    const socket = this.socket;
    if (!socket?.connected) return Promise.reject(new Error('socket not connected'));
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`${event} timed out`)), timeoutMs);
      socket.emit(event, payload, (reply: T) => {
        clearTimeout(timer);
        resolve(reply);
      });
    });
  }

  onStatus(cb: (s: SocketStatus) => void): () => void {
    this.statusListeners.add(cb);
    return () => {
      this.statusListeners.delete(cb);
    };
  }

  /** Ref-counted: Subscribe is sent on the first handler, Unsubscribe on the last. */
  subscribe(topic: string, handler: Handler): () => void {
    let set = this.handlers.get(topic);
    if (!set) {
      set = new Set();
      this.handlers.set(topic, set);
      if (this.socket?.connected) this.socket.emit(CLIENT_EVENTS.SUBSCRIBE, { topic });
    }
    set.add(handler);
    return () => {
      const current = this.handlers.get(topic);
      if (!current) return;
      current.delete(handler);
      if (current.size === 0) {
        this.handlers.delete(topic);
        if (this.socket?.connected) this.socket.emit(CLIENT_EVENTS.UNSUBSCRIBE, { topic });
      }
    };
  }

  private setStatus(s: SocketStatus) {
    if (this.status === s) return;
    this.status = s;
    for (const l of this.statusListeners) l(s);
  }
}

export const socketClient = new SocketClient();
