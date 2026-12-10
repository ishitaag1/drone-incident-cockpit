import { afterEach, describe, expect, it } from 'vitest';
import type { IncidentEvent } from '@cockpit/protocol';
import { parseDefects, setDefectsForTest } from '../src/defects';
import { liveEventFor } from '../src/incidents/socket';
import { IncidentStore } from '../src/incidents/store';

/** Injected defects (docs/bug-injection.md): off = healthy, on = the documented symptom. */
const SITE = { latitude: 18.5613, longitude: 73.6944 };

function crewWithMarkerByBen() {
  let t = 1_000;
  let tok = 0;
  const store = new IncidentStore({ now: () => (t += 10), newToken: () => `tok-${++tok}` });
  const asha = store.start({ title: 'Fire', name: 'Asha' });
  const ben = store.join(asha.snapshot.incident!.id, { name: 'Ben' });
  const id = asha.snapshot.incident!.id;
  store.addMarker(id, ben.participant.id, { location: SITE, label: 'Ben spot' });
  const added = store.events(id, ben.participant.id, 0).find((e) => e.type === 'marker.added')!;
  return { asha: asha.participant.id, ben: ben.participant.id, added };
}

afterEach(() => setDefectsForTest([]));

describe('defect switch', () => {
  it('parses a comma list, ignores unknown ids, and is empty by default', () => {
    expect([...parseDefects(' d5, D7 ,X9,')]).toEqual(['D5', 'D7']);
    expect(parseDefects(undefined).size).toBe(0);
    expect(parseDefects('').size).toBe(0);
  });
});

describe('D7 · marker history credited to the lead', () => {
  it('off: credited to the person who added it', () => {
    const { ben, added } = crewWithMarkerByBen();
    expect(added.actorId).toBe(ben);
  });
  it('on: credited to the lead, while the marker itself still names its author', () => {
    setDefectsForTest(['D7']);
    const { asha, ben, added } = crewWithMarkerByBen();
    expect(added.actorId).toBe(asha);
    expect(added.type === 'marker.added' && added.data.marker.authorId).toBe(ben);
  });
});

describe('D5 · new marker not delivered live to others', () => {
  const event = {
    seq: 4,
    incidentId: 'inc-1',
    at: 1,
    actorId: 'p-2',
    type: 'marker.added',
    data: { marker: { id: 'm-1', incidentId: 'inc-1', authorId: 'p-2', location: SITE, label: 'x', createdAt: 1, removedAt: null } },
  } as IncidentEvent;
  it('off: everyone gets the marker', () => {
    expect(liveEventFor(event, 'p-1')).toBe(event);
    expect(liveEventFor(event, 'p-2')).toBe(event);
  });
  it('on: only the author gets it; others get a same-seq placeholder (no gap)', () => {
    setDefectsForTest(['D5']);
    expect(liveEventFor(event, 'p-2')).toBe(event);
    expect(liveEventFor(event, 'p-1')).toMatchObject({ seq: 4, type: 'redacted' });
  });
});
