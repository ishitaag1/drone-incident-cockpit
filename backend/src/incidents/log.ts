import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { IncidentEvent } from '@cockpit/protocol';

/**
 * What the incident store persists. One record per line, in the order they happened.
 *
 * - `event`: an incident event exactly as appended (the source of truth for all state).
 * - `token`: a participant's access token, stored only as a SHA-256 hash.
 * - `op`:    an opId already handled for a marker or message, so a retry that spans a
 *            backend restart still returns the first result instead of acting twice.
 */
export type IncidentLogRecord =
  | { k: 'event'; e: IncidentEvent }
  | { k: 'token'; incidentId: string; participantId: string; hash: string }
  | { k: 'op'; incidentId: string; key: string; kind: 'marker' | 'message'; id: string };

export interface IncidentLog {
  /** Every record written so far, oldest first. Unreadable lines are skipped and counted. */
  load(): { records: IncidentLogRecord[]; skipped: number };
  /** Must be durable (or throw) before returning: the store only changes state after it. */
  append(record: IncidentLogRecord): void;
}

/** Keeps records in memory. For tests, and the default when no file is configured. */
export class MemoryIncidentLog implements IncidentLog {
  readonly records: IncidentLogRecord[] = [];
  load() {
    return { records: [...this.records], skipped: 0 };
  }
  append(record: IncidentLogRecord): void {
    this.records.push(structuredClone(record));
  }
}

/**
 * Append-only JSON-lines file. `appendFileSync` keeps writes in request order and makes a
 * failed write fail the request (nothing is silently lost). A torn last line from a crash
 * mid-write is skipped on load.
 */
export class FileIncidentLog implements IncidentLog {
  constructor(private readonly path: string) {
    mkdirSync(dirname(path), { recursive: true });
  }

  load() {
    if (!existsSync(this.path)) return { records: [], skipped: 0 };
    const records: IncidentLogRecord[] = [];
    let skipped = 0;
    for (const line of readFileSync(this.path, 'utf8').split('\n')) {
      if (!line.trim()) continue;
      try {
        const r = JSON.parse(line) as IncidentLogRecord;
        if (r && (r.k === 'event' || r.k === 'token' || r.k === 'op')) records.push(r);
        else skipped++;
      } catch {
        skipped++;
      }
    }
    return { records, skipped };
  }

  append(record: IncidentLogRecord): void {
    appendFileSync(this.path, `${JSON.stringify(record)}\n`, 'utf8');
  }
}
