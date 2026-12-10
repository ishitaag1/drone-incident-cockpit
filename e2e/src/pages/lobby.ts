import { expect, type Locator } from '@playwright/test';
import type { Actor } from '../support/actors.js';

/**
 * The incident lobby (`/incidents`): start an incident or pick one to join.
 * Selectors use the product's stable `data-testid` hooks; assertions use visible text.
 */
export class LobbyPage {
  constructor(private readonly actor: Actor) {}

  private get page() {
    return this.actor.page;
  }

  async open(): Promise<void> {
    this.actor.log('opens the incident lobby');
    await this.page.goto(`/incidents${this.actor.locationQuery}`, { waitUntil: 'domcontentloaded' });
    await expect(this.page.getByTestId('incident-start-form')).toBeVisible();
  }

  /** Fill the start form and submit. Returns the new incident's id, read from the URL the user lands on. */
  async startIncident(title: string, name: string): Promise<string> {
    this.actor.log(`starts incident “${title}” as ${name}`);
    await this.page.getByTestId('incident-start-title').fill(title);
    await this.page.getByTestId('incident-start-name').fill(name);
    await this.page.getByTestId('incident-start-submit').click();
    await this.page.waitForURL(/\/incidents\/[^/?#]+/, { waitUntil: 'commit' });
    const id = new URL(this.page.url()).pathname.split('/').pop()!;
    this.actor.log(`landed on incident ${id}`);
    return id;
  }

  /** The lobby row for an incident, as listed for this user. */
  row(incidentId: string): Locator {
    return this.page.getByTestId(`incident-row-${incidentId}`);
  }
}
