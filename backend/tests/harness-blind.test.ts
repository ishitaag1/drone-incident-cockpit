import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The browser test harness (e2e/) must not know which injected defect is active: it runs the
 * same checks every time and discovers behaviour from the product. This fails if anything in
 * the harness refers to the defect switch, its modules, its documentation or a defect ID, or
 * if the switch leaks into the configuration the browser receives. See docs/bug-injection.md.
 */
const ROOT = path.resolve(__dirname, '../..');
const FORBIDDEN: Array<[RegExp, string]> = [
  [/PRODUCT_DEFECTS/, 'the defect environment variable'],
  [/__PRODUCT_DEFECTS__/, 'the compiled defect constant'],
  [/defects(\.js|\.ts|')/, 'a defects module'],
  [/bug-injection/, 'the bug-injection documentation'],
  [/\bD[1-7]\b/, 'a defect ID'],
];
const SKIP = new Set(['node_modules', 'reports', 'test-results', 'playwright-report']);

function filesUnder(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) out.push(...filesUnder(p));
    else if (/\.(ts|tsx|js|mjs|cjs|json|md|ya?ml)$/.test(name) && name !== 'package-lock.json') out.push(p);
  }
  return out;
}

describe('the test harness is blind to injected defects', () => {
  it('nothing under e2e/ refers to the defect switch or a defect ID', () => {
    const hits: string[] = [];
    for (const file of filesUnder(path.join(ROOT, 'e2e'))) {
      const lines = readFileSync(file, 'utf8').split('\n');
      lines.forEach((line, i) => {
        for (const [re, what] of FORBIDDEN) if (re.test(line)) hits.push(`${path.relative(ROOT, file)}:${i + 1} mentions ${what}`);
      });
    }
    expect(hits).toEqual([]);
  });

  it('the browser configuration never carries the defect switch', () => {
    for (const f of ['frontend/public/config.js', 'frontend/docker-entrypoint.sh']) {
      expect(readFileSync(path.join(ROOT, f), 'utf8'), f).not.toMatch(/DEFECT/i);
    }
  });

  it('the backend only reads the switch in its defects module', () => {
    const readers = filesUnder(path.join(ROOT, 'backend/src')).filter((f) => readFileSync(f, 'utf8').includes('PRODUCT_DEFECTS'));
    expect(readers.map((f) => path.relative(ROOT, f).replace(/\\/g, '/'))).toEqual(['backend/src/defects.ts']);
  });
});
