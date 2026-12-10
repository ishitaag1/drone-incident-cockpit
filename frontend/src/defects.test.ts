import { afterEach, describe, expect, it } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import type { IncidentEvent, IncidentSnapshot } from '@cockpit/protocol';
import { parseDefects, setDefectsForTest } from './defects';
import { droneFreshness } from './telemetry/droneFreshness';
import { useIncidentStore } from './incidents/incident.store';
import { useSubmit } from './incidents/useSubmit';
import { stickyPosition } from './components/CesiumMap';

/**
 * Injected defects (docs/bug-injection.md): each must be invisible when off and produce its
 * documented symptom when on. D4 (video) needs a real stream; it is checked in the browser.
 */
afterEach(() => setDefectsForTest([]));

const up = { socketConnected: true, simulatorConnected: true };
const T0 = 1_000_000;

describe('defect switch', () => {
  it('is empty by default and ignores unknown ids', () => {
    expect([...parseDefects('d2, D9, D4')]).toEqual(['D2', 'D4']);
    expect(parseDefects(undefined).size).toBe(0);
  });
});

describe('D1 · double-click sends two joins', () => {
  async function doubleClick() {
    const calls: string[] = [];
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const { result } = renderHook(() =>
      useSubmit(async (opId: string) => {
        calls.push(opId);
        await gate;
      }),
    );
    await act(async () => {
      const a = result.current.run();
      const b = result.current.run();
      release();
      await Promise.all([a, b]);
    });
    return calls;
  }
  it('off: one request', async () => {
    expect(await doubleClick()).toHaveLength(1);
  });
  it('on: two requests with different opIds', async () => {
    setDefectsForTest(['D1']);
    const calls = await doubleClick();
    expect(calls).toHaveLength(2);
    expect(calls[0]).not.toBe(calls[1]);
  });
});

describe('D2 · data that stopped arriving still looks current', () => {
  const meta = { global_position: { receivedAt: T0 - 9000, sourceAt: T0 - 9000 }, battery: { receivedAt: T0 - 9000, sourceAt: null } };
  it('off: 9 s old data is stale', () => {
    const f = droneFreshness(meta, T0, up);
    expect(f.state).toBe('stale');
    expect(f.attr('battery')).toBe('stale');
  });
  it('on: the same data reads live', () => {
    setDefectsForTest(['D2']);
    const f = droneFreshness(meta, T0, up);
    expect(f.state).toBe('live');
    expect(f.attr('battery')).toBe('live');
  });
  it('on: a lost connection is still shown (only the ageing is broken)', () => {
    setDefectsForTest(['D2']);
    expect(droneFreshness(meta, T0, { ...up, socketConnected: false }).state).toBe('offline');
  });
});

describe('D3 · map position only refreshed on status change', () => {
  const at = (lat: number) => ({ latitude: lat, longitude: 73.7, height: 30, elevation: 600 });
  it('on: a drone that keeps flying is drawn where its status last changed', () => {
    expect(stickyPosition('d-x', 'in_flight', at(18.5)).latitude).toBe(18.5);
    expect(stickyPosition('d-x', 'in_flight', at(18.6)).latitude).toBe(18.5);
    expect(stickyPosition('d-x', 'landing', at(18.7)).latitude).toBe(18.7);
  });
});

describe('D6 · catch-up after a reconnect skips a missed event', () => {
  const snap: IncidentSnapshot = {
    incident: null,
    participants: [],
    markers: [],
    messages: [],
    lastSeq: 2,
  } as unknown as IncidentSnapshot;
  const msg = (seq: number): IncidentEvent =>
    ({
      seq,
      incidentId: 'inc-1',
      at: seq,
      actorId: 'p-1',
      type: 'message.posted',
      data: { message: { id: `c-${seq}`, incidentId: 'inc-1', authorId: 'p-1', text: `m${seq}`, to: null, sentAt: seq } },
    }) as unknown as IncidentEvent;
  const fresh = () => {
    useIncidentStore.getState().clear();
    useIncidentStore.getState().load('inc-1', snap);
  };
  it('off: a hole at the start of the catch-up is reported, so it gets fetched', () => {
    fresh();
    expect(useIncidentStore.getState().receive([msg(4), msg(5)], { catchUp: true })).toBe('gap');
    expect(useIncidentStore.getState().state.lastSeq).toBe(2);
  });
  it('on: the hole is skipped and the missed message never appears', () => {
    setDefectsForTest(['D6']);
    fresh();
    expect(useIncidentStore.getState().receive([msg(4), msg(5)], { catchUp: true })).toBe('applied');
    const { state } = useIncidentStore.getState();
    expect(state.lastSeq).toBe(5);
    expect(state.messages.map((m) => m.text)).toEqual(['m4', 'm5']);
  });
  it('on: live events (not catch-up) still detect gaps', () => {
    setDefectsForTest(['D6']);
    fresh();
    expect(useIncidentStore.getState().receive([msg(4)])).toBe('gap');
  });
});
