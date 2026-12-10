import type { Browser, BrowserContext, LaunchOptions, Page, TestInfo } from '@playwright/test';
import { test } from '@playwright/test';
import { env } from './env.js';
import { TelemetryTap } from './telemetry-tap.js';

/**
 * One simulated person: an isolated browser context (own cookies and sessionStorage, so the
 * product treats it as a different participant) with one page, plus the evidence gathered
 * while they used the product.
 */
export interface ConsoleEntry {
  at: string;
  type: string;
  text: string;
  url?: string;
}
export interface FailedRequest {
  at: string;
  method: string;
  url: string;
  status: number | null;
  failure?: string;
}

export interface Evidence {
  console: ConsoleEntry[];
  pageErrors: ConsoleEntry[];
  failedRequests: FailedRequest[];
  /** Timestamped steps, written by tests through `actor.log`. */
  log: string[];
}

/**
 * Known environment noise, not product defects. Each entry says why it is tolerated.
 * Anything not matched here counts as unexpected and is reported.
 */
const KNOWN_NOISE: Array<{ match: RegExp; why: string }> = [
  { match: /api\.cesium\.com|assets\.ion\.cesium\.com|Cesium World Terrain unavailable/i, why: 'No Cesium ion token: terrain falls back to flat (documented in docs/baseline.md)' },
  { match: /status of 401 \(\)$/, why: 'Same Cesium ion 401, logged by the browser without a URL' },
  { match: /fonts\.(googleapis|gstatic)\.com/i, why: 'Web font CDN, unrelated to the product' },
  { match: /mt\d?\.google\.com\/vt|tile\.openstreetmap\.org/i, why: 'Map tile CDN availability (needs internet)' },
  { match: /WebGL|GPU stall|GL Driver Message|swiftshader/i, why: 'Headless browser graphics warnings' },
];

export const isKnownNoise = (text: string) => KNOWN_NOISE.some((n) => n.match.test(text));

const now = () => new Date().toISOString();

export class Actor {
  readonly evidence: Evidence = { console: [], pageErrors: [], failedRequests: [], log: [] };
  /** Set when the person was opened with `tap: true`. */
  tap: TelemetryTap | null = null;
  /** Requests a test expects to fail (e.g. a refused write); they are not reported as unexpected. */
  private expectedFailures: RegExp[] = [];

  constructor(
    readonly name: string,
    readonly context: BrowserContext,
    readonly page: Page,
    /** `?lat=&lon=` for this person's mocked location, or '' (append to product URLs). */
    readonly locationQuery: string,
  ) {
    page.on('console', (m) => {
      if (m.type() === 'error' || m.type() === 'warning') {
        this.evidence.console.push({ at: now(), type: m.type(), text: m.text(), url: m.location().url || undefined });
      }
    });
    page.on('pageerror', (e) => this.evidence.pageErrors.push({ at: now(), type: 'pageerror', text: `${e.name}: ${e.message}` }));
    page.on('requestfailed', (r) =>
      this.evidence.failedRequests.push({ at: now(), method: r.method(), url: r.url(), status: null, failure: r.failure()?.errorText }),
    );
    page.on('response', (r) => {
      if (r.status() >= 400) this.evidence.failedRequests.push({ at: now(), method: r.request().method(), url: r.url(), status: r.status() });
    });
  }

  /** Timestamped step in this person's log (attached to the report). */
  log(message: string): void {
    this.evidence.log.push(`${now()} [${this.name}] ${message}`);
  }

  expectRequestFailure(url: RegExp): void {
    this.expectedFailures.push(url);
  }

  /** Console errors, page errors and failed requests that are neither known noise nor expected. */
  unexpectedProblems(): string[] {
    const out: string[] = [];
    for (const c of this.evidence.console) {
      const where = `${c.text} ${c.url ?? ''}`;
      // A failure the test caused on purpose is also logged by the browser console; tolerate that too.
      if (c.type === 'error' && !isKnownNoise(where) && !this.expectedFailures.some((x) => x.test(where))) out.push(`console error: ${c.text}`);
    }
    for (const e of this.evidence.pageErrors) out.push(`page error: ${e.text}`);
    for (const r of this.evidence.failedRequests) {
      // Aborted requests are normal when a page navigates away or a video session is replaced.
      if (r.failure === 'net::ERR_ABORTED') continue;
      if (isKnownNoise(r.url) || this.expectedFailures.some((x) => x.test(`${r.url} ${r.failure ?? ''}`))) continue;
      out.push(`request failed: ${r.method} ${r.url} → ${r.status ?? r.failure}`);
    }
    return out;
  }

  /** The participant token this person's tab holds for an incident (read as the app stores it). */
  async tokenFor(incidentId: string): Promise<{ participantId: string; token: string } | null> {
    const raw = await this.page.evaluate((key) => sessionStorage.getItem(key), `lir.session.${incidentId}`);
    return raw ? (JSON.parse(raw) as { participantId: string; token: string }) : null;
  }
}

export interface ActorOptions {
  /** Mocked location for this person (assumption A4: passed as `?lat=&lon=`). */
  location?: { latitude: number; longitude: number };
  /** Browser window size. Default 1440×900 (desktop). */
  viewport?: { width: number; height: number };
  /** Put a TelemetryTap on this person's live connection (see telemetry-tap.ts). */
  tap?: boolean;
  /**
   * Run this person in a separate browser process, like a separate device. Default: yes for
   * everyone after the first person in a test. Contexts in one browser share its GPU and network
   * processes, so several live 3D maps in one browser starve each other: a click was measured
   * waiting over 10 s for input acknowledgement, which no real responder (one page, own device)
   * experiences. Pass `false` to share the main browser.
   */
  ownBrowser?: boolean;
}

/** Extra overall test time per additional person (see Cast.open). */
const EXTRA_PERSON_BUDGET_MS = 30_000;

/** Creates actors for one test and cleans them up afterwards. Teardown only: no assertions here. */
export class Cast {
  readonly actors: Actor[] = [];
  private readonly extraBrowsers: Browser[] = [];

  constructor(
    private readonly browser: Browser,
    private readonly launchOptions: LaunchOptions = {},
  ) {}

  async open(name: string, opts: ActorOptions = {}): Promise<Actor> {
    let browser = this.browser;
    if (this.actors.length > 0) {
      // Each extra person is another browser with a live 3D map on the same machine; give the
      // test that much more overall time. Product limits asserted inside the test (e.g. how fast
      // a message reaches others) are unchanged.
      test.info().setTimeout(test.info().timeout + EXTRA_PERSON_BUDGET_MS);
    }
    if (opts.ownBrowser ?? this.actors.length > 0) {
      browser = await this.browser.browserType().launch(this.launchOptions);
      this.extraBrowsers.push(browser);
    }
    const context = await browser.newContext({
      baseURL: env.appUrl,
      viewport: opts.viewport ?? { width: 1440, height: 900 },
    });
    context.setDefaultTimeout(env.timeouts.action);
    context.setDefaultNavigationTimeout(env.timeouts.navigation);
    const page = await context.newPage();
    const query = opts.location ? `?lat=${opts.location.latitude}&lon=${opts.location.longitude}` : '';
    const actor = new Actor(name, context, page, query);
    if (opts.tap) actor.tap = await TelemetryTap.attach(context);
    this.actors.push(actor);
    actor.log(`opened browser context${opts.location ? ` at ${opts.location.latitude}, ${opts.location.longitude}` : ''}`);
    return actor;
  }

  /** Attach evidence for every actor; on failure also a screenshot of each actor's page. */
  async attachEvidence(testInfo: TestInfo): Promise<void> {
    const failed = testInfo.status !== testInfo.expectedStatus;
    for (const a of this.actors) {
      const tap = a.tap ? { framesSeen: a.tap.frames.length, framesInjected: a.tap.injected, framesHeldBack: a.tap.dropped } : undefined;
      await testInfo.attach(`${a.name}-evidence.json`, {
        body: JSON.stringify({ ...a.evidence, tap, unexpected: a.unexpectedProblems() }, null, 2),
        contentType: 'application/json',
      });
      if (failed && !a.page.isClosed()) {
        const shot = await a.page.screenshot({ fullPage: false, timeout: 5_000 }).catch(() => null);
        if (shot) await testInfo.attach(`${a.name}-on-failure.png`, { body: shot, contentType: 'image/png' });
      }
    }
  }

  async closeAll(): Promise<void> {
    for (const a of this.actors) await a.context.close().catch(() => undefined);
    for (const b of this.extraBrowsers) await b.close().catch(() => undefined);
  }
}
