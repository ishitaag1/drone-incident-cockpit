import { expect, type Locator } from '@playwright/test';
import type { Actor } from '../support/actors.js';
import { ChatPanel, DronePanel, HistoryPanel, MapView, MarkerPanel } from './workspace.js';

export interface VisibleParticipant {
  /** Name as displayed, without the "(you)" marker. */
  name: string;
  /** Whether this row is marked as the viewer ("(you)"). */
  isMe: boolean;
  /** The presence pill as displayed: online / away / left. */
  presence: string;
}

/** One incident's page (`/incidents/:id`): join form, then the shared workspace. */
export class IncidentPage {
  constructor(
    private readonly actor: Actor,
    readonly incidentId: string,
  ) {}

  private get page() {
    return this.actor.page;
  }

  async open(): Promise<void> {
    this.actor.log(`opens incident ${this.incidentId}`);
    await this.page.goto(`/incidents/${this.incidentId}${this.actor.locationQuery}`, { waitUntil: 'domcontentloaded' });
  }

  /**
   * Reload like a user pressing F5. Waits only for the document; callers then wait for the
   * state that matters (e.g. the workspace), not for every map tile and font to finish.
   */
  async reload(): Promise<void> {
    this.actor.log('reloads the page');
    await this.page.reload({ waitUntil: 'domcontentloaded' });
  }

  /** Enter a name and press Join (once, or `clicks` times to imitate an impatient user). */
  async join(name: string, clicks = 1): Promise<void> {
    this.actor.log(`joins as ${name}${clicks > 1 ? ` (${clicks} rapid clicks)` : ''}`);
    await this.page.getByTestId('join-name').fill(name);
    const button = this.page.getByTestId('join-submit');
    await button.click();
    // Extra clicks may land while the request is in flight (button disabled) or after it
    // finished (button gone); either way the product must not add the person twice.
    for (let i = 1; i < clicks; i++) await button.click({ force: true, timeout: 1_000 }).catch(() => undefined);
    await this.expectInWorkspace();
  }

  async expectInWorkspace(): Promise<void> {
    await expect(this.page.getByTestId('incident-workspace')).toBeVisible({ timeout: 15_000 });
  }

  get title(): Locator {
    return this.page.getByTestId('incident-title');
  }
  get status(): Locator {
    return this.page.getByTestId('incident-status');
  }
  /** "Name (role)" for the viewer. */
  get me(): Locator {
    return this.page.getByTestId('incident-me');
  }
  /** "N present" */
  get presentCount(): Locator {
    return this.page.getByTestId('participant-count');
  }
  get updates(): Locator {
    return this.page.getByTestId('incident-sync-status');
  }

  get drones(): DronePanel {
    return new DronePanel(this.actor);
  }
  get map(): MapView {
    return new MapView(this.actor);
  }
  get chat(): ChatPanel {
    return new ChatPanel(this.actor);
  }
  get markers(): MarkerPanel {
    return new MarkerPanel(this.actor);
  }
  get history(): HistoryPanel {
    return new HistoryPanel(this.actor);
  }
  get videoState(): Locator {
    return this.page.getByTestId('video-state');
  }

  async leave(): Promise<void> {
    this.actor.log('leaves the incident');
    await this.page.getByTestId('incident-leave').click();
    await expect(this.page.getByTestId('incident-left')).toBeVisible();
  }

  /** End for everyone: press End, then confirm. */
  async end(): Promise<void> {
    this.actor.log('ends the incident (and confirms)');
    await this.page.getByTestId('incident-end').click();
    await this.page.getByTestId('incident-end-confirm').click();
    await expect(this.status).toHaveText('ended');
  }

  /** Participants exactly as the user sees them in the list(s), in display order. */
  async visibleParticipants(): Promise<VisibleParticipant[]> {
    const rows = this.page.locator('[data-testid^="participant-row-"]');
    const out: VisibleParticipant[] = [];
    for (const row of await rows.all()) {
      const name = ((await row.locator('.device-name').textContent()) ?? '').trim();
      out.push({
        name: name.replace(/\s*\(you\)\s*$/, ''),
        isMe: /\(you\)\s*$/.test(name),
        presence: ((await row.locator('.pill').textContent()) ?? '').trim(),
      });
    }
    return out;
  }
}
