import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, relative } from 'node:path';
import type { FullResult, Reporter, TestCase, TestResult } from '@playwright/test/reporter';

interface Row {
  level: string;
  title: string;
  status: TestResult['status'];
  expected: boolean;
  durationMs: number;
  error?: string;
  attachments: string[];
  startedAt: string;
}

/**
 * Writes a short readable summary (reports/summary.md) next to Playwright's JSON and HTML
 * reports: totals per level, then one line per test with its outcome, duration, the first
 * line of any error and where its evidence is.
 */
export default class MarkdownReporter implements Reporter {
  private rows: Row[] = [];
  private startedAt = new Date();

  constructor(private readonly options: { outputFile?: string } = {}) {}

  onTestEnd(test: TestCase, result: TestResult): void {
    const level = test.parent.project()?.name ?? 'unknown';
    this.rows.push({
      level,
      title: test.titlePath().slice(3).join(' › ') || test.title,
      status: result.status,
      expected: result.status === test.expectedStatus,
      durationMs: result.duration,
      error: result.error?.message?.split('\n').find((l) => l.trim())?.replace(/\u001b\[[0-9;]*m/g, '').slice(0, 200),
      attachments: result.attachments.filter((a) => a.path).map((a) => a.path!),
      startedAt: result.startTime.toISOString(),
    });
  }

  onEnd(result: FullResult): void {
    const file = this.options.outputFile ?? 'reports/summary.md';
    mkdirSync(dirname(file), { recursive: true });
    const run = existsSync('reports/run.json') ? (JSON.parse(readFileSync('reports/run.json', 'utf8')) as Record<string, unknown>) : {};

    const levels = [...new Set(this.rows.map((r) => r.level))].sort();
    const count = (rows: Row[], s: TestResult['status']) => rows.filter((r) => r.status === s).length;
    const lines: string[] = [];
    lines.push('# E2E run summary', '');
    lines.push(`- **Overall:** ${result.status.toUpperCase()}`);
    lines.push(`- **Started:** ${this.startedAt.toISOString()} · **Duration:** ${(result.duration / 1000).toFixed(1)} s`);
    lines.push(`- **App:** ${String(run.appUrl ?? '?')} · **API:** ${String(run.apiUrl ?? '?')} · **Browser:** ${String(run.browserChannel ?? '?')}`);
    lines.push(`- **Health at start:** ${JSON.stringify(run.health ?? null)}`, '');
    lines.push('| Level | Passed | Failed | Skipped (blocked) |', '|---|---|---|---|');
    for (const lvl of levels) {
      const rows = this.rows.filter((r) => r.level === lvl);
      lines.push(`| ${lvl} | ${count(rows, 'passed')} | ${count(rows, 'failed') + count(rows, 'timedOut') + count(rows, 'interrupted')} | ${count(rows, 'skipped')} |`);
    }
    lines.push('', '## Tests', '', '| Level | Test | Result | Time | Notes |', '|---|---|---|---|---|');
    for (const r of this.rows) {
      const mark = r.status === 'passed' ? 'PASS' : r.status === 'skipped' ? 'BLOCKED/SKIPPED' : 'FAIL';
      const notes = [r.error ? `\`${r.error.replace(/\|/g, '\\|')}\`` : '', r.status !== 'passed' && r.attachments.length ? `evidence: ${r.attachments.map((p) => relative(process.cwd(), p)).join(', ')}` : '']
        .filter(Boolean)
        .join(' · ');
      lines.push(`| ${r.level} | ${r.title.replace(/\|/g, '\\|')} | ${mark} | ${(r.durationMs / 1000).toFixed(1)} s | ${notes} |`);
    }
    lines.push('', 'Machine-readable: `reports/results.json` · Full report with traces: `npx playwright show-report reports/html`', '');
    writeFileSync(file, lines.join('\n'));
  }
}
