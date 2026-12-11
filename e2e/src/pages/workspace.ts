import { expect, type Locator, type Page } from '@playwright/test';
import type { Actor } from '../support/actors.js';

/**
 * The parts of the shared incident workspace, as a person uses them. Selectors are the
 * product's `data-testid` hooks; what the tests compare is visible text and the product's
 * documented `data-*` state attributes (freshness, author, coordinates).
 */

/** Drone list and the selected drone's details. */
export class DronePanel {
  constructor(private readonly actor: Actor) {}
  private get page(): Page {
    return this.actor.page;
  }

  row(droneId: string): Locator {
    return this.page.getByTestId(`incident-drone-row-${droneId}`);
  }
  get rows(): Locator {
    return this.page.locator('[data-testid^="incident-drone-row-"]');
  }
  get detail(): Locator {
    return this.page.getByTestId('drone-detail');
  }
  field(key: string): Locator {
    return this.page.getByTestId(`drone-field-${key}`);
  }
  get linkWarning(): Locator {
    return this.page.getByTestId('telemetry-link-warning');
  }

  async select(droneId: string): Promise<void> {
    this.actor.log(`selects ${droneId}`);
    await this.row(droneId).click();
    await expect(this.detail).toHaveAttribute('data-drone-id', droneId);
  }

  /** Drone ids in the list, in display order. */
  async ids(): Promise<string[]> {
    return this.rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-drone-id') ?? ''));
  }

  /** Freshness of every listed drone, as the list shows it. */
  async freshness(): Promise<Record<string, string>> {
    return this.rows.evaluateAll((els) => Object.fromEntries(els.map((e) => [e.getAttribute('data-drone-id'), e.getAttribute('data-freshness')])));
  }

  /** A headline field's visible text, parsed as a number (null when not numeric). */
  async number(key: string): Promise<number | null> {
    const t = ((await this.field(key).textContent()) ?? '').trim();
    const m = /^-?\d+(\.\d+)?/.exec(t);
    return m ? Number(m[0]) : null;
  }
}

export interface DrawnPoint {
  id: string;
  latitude: number;
  longitude: number;
  label: string;
}

/**
 * The map. Positions are read back from what Cesium has drawn (entity positions converted from
 * Earth-centred Cartesian to latitude/longitude) through the product's read-only debug hook
 * `window.__incidentMap`, not from the product's data store.
 */
export class MapView {
  constructor(private readonly actor: Actor) {}
  private get page(): Page {
    return this.actor.page;
  }
  get canvas(): Locator {
    return this.page.getByTestId('incident-map');
  }
  async ready(): Promise<void> {
    await expect
      .poll(() => this.page.evaluate(() => !!window.__incidentMap), { message: 'map debug hook available', timeout: 45_000 })
      .toBe(true);
  }
  drones(): Promise<DrawnPoint[]> {
    return this.page.evaluate(() => window.__incidentMap?.drones() ?? []);
  }
  markers(): Promise<DrawnPoint[]> {
    return this.page.evaluate(() => window.__incidentMap?.markers() ?? []);
  }
}

declare global {
  interface Window {
    __incidentMap?: { drones(): DrawnPoint[]; markers(): DrawnPoint[] };
  }
}

export interface VisibleMessage {
  id: string;
  authorId: string;
  author: string;
  text: string;
  direct: boolean;
}

export class ChatPanel {
  constructor(private readonly actor: Actor) {}
  private get page(): Page {
    return this.actor.page;
  }
  get input(): Locator {
    return this.page.getByTestId('chat-input');
  }
  get sendButton(): Locator {
    return this.page.getByTestId('chat-send');
  }
  get messages(): Locator {
    return this.page.locator('[data-testid^="chat-msg-"]');
  }
  get pending(): Locator {
    return this.page.getByTestId('chat-pending');
  }

  /** Type and send. `to` = names of recipients for a private message; omit for everyone. */
  async send(text: string, to: string[] = []): Promise<void> {
    this.actor.log(`sends “${text}”${to.length ? ` privately to ${to.join(', ')}` : ' to everyone'}`);
    if (to.length) {
      for (const name of to) await this.page.getByRole('group', { name: 'Send to' }).getByRole('button', { name, exact: true }).click();
    } else {
      await this.page.getByTestId('chat-to-all').click();
    }
    await this.input.fill(text);
    await this.sendButton.click();
  }

  /** Messages exactly as listed, in display order. */
  async list(): Promise<VisibleMessage[]> {
    return this.messages.evaluateAll((els) =>
      els.map((e) => ({
        id: (e.getAttribute('data-testid') ?? '').replace('chat-msg-', ''),
        authorId: e.getAttribute('data-author-id') ?? '',
        author: e.querySelector('.chat-author')?.textContent?.trim() ?? '',
        text: e.querySelector('.chat-text')?.textContent?.trim() ?? '',
        direct: e.getAttribute('data-direct') === 'true',
      })),
    );
  }

  /** The sent message with this exact text (must be listed exactly once). */
  byText(text: string): Locator {
    return this.messages.filter({ has: this.page.locator('.chat-text', { hasText: new RegExp(`^${escape(text)}$`) }) });
  }
}

export interface VisibleMarker {
  id: string;
  authorId: string;
  label: string;
  latitude: number;
  longitude: number;
  credit: string;
}

export class MarkerPanel {
  constructor(private readonly actor: Actor) {}
  private get page(): Page {
    return this.actor.page;
  }
  get rows(): Locator {
    return this.page.locator('[data-testid^="marker-row-"]');
  }

  /** "Mark a spot", click the map at a point of its canvas (fraction of width/height), name it, send. */
  async place(label: string, at = { x: 0.5, y: 0.5 }): Promise<void> {
    this.actor.log(`marks a spot on the map at (${at.x}, ${at.y}) named “${label}”`);
    await this.page.getByTestId('marker-place').click();
    await expect(this.page.getByTestId('marker-placing-hint')).toBeVisible();
    const box = await this.page.getByTestId('incident-map').boundingBox();
    if (!box) throw new Error('map not visible');
    await this.page.mouse.click(box.x + box.width * at.x, box.y + box.height * at.y);
    await expect(this.page.getByTestId('marker-form')).toBeVisible();
    await this.page.getByTestId('marker-label').fill(label);
    await this.page.getByTestId('marker-send').click();
  }

  async list(): Promise<VisibleMarker[]> {
    return this.rows.evaluateAll((els) =>
      els.map((e) => ({
        id: (e.getAttribute('data-testid') ?? '').replace('marker-row-', ''),
        authorId: e.getAttribute('data-author-id') ?? '',
        label: e.querySelector('.device-name')?.textContent?.trim() ?? '',
        latitude: Number(e.getAttribute('data-lat')),
        longitude: Number(e.getAttribute('data-lon')),
        credit: e.querySelector('.device-sub')?.textContent?.split('·')[0]?.trim() ?? '',
      })),
    );
  }
}

export interface VisibleEvent {
  seq: number;
  id: string;
  type: string;
  actorId: string;
  at: number;
  text: string;
}

export class HistoryPanel {
  constructor(private readonly actor: Actor) {}
  private get page(): Page {
    return this.actor.page;
  }
  get entries(): Locator {
    return this.page.locator('[data-testid^="timeline-event-"]');
  }
  async list(): Promise<VisibleEvent[]> {
    return this.entries.evaluateAll((els) =>
      els.map((e) => ({
        seq: Number((e.getAttribute('data-testid') ?? '').replace('timeline-event-', '')),
        id: e.getAttribute('data-event-id') ?? '',
        type: e.getAttribute('data-type') ?? '',
        actorId: e.getAttribute('data-actor-id') ?? '',
        at: Number(e.getAttribute('data-at')),
        text: (e.textContent ?? '').replace(/\s+/g, ' ').trim(),
      })),
    );
  }
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
