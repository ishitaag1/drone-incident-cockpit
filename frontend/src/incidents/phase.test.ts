import { describe, expect, it } from 'vitest';
import { nextPhase, type Phase, type PhaseAction } from './phase';

const run = (start: Phase, ...actions: PhaseAction[]) => actions.reduce(nextPhase, start);

describe('incident page phases', () => {
  it('guest flow: loading → join → joining → joined → leaving → left → join', () => {
    const p = run(
      { kind: 'loading' },
      { type: 'LOADED_GUEST' },
      { type: 'JOIN_START' },
      { type: 'JOIN_OK' },
      { type: 'LEAVE_START' },
      { type: 'LEAVE_OK' },
      { type: 'REJOIN' },
    );
    expect(p).toEqual({ kind: 'join' });
  });

  it('a second JOIN_START while joining is ignored', () => {
    const joining = run({ kind: 'join' }, { type: 'JOIN_START' });
    expect(nextPhase(joining, { type: 'JOIN_START' })).toBe(joining);
  });

  it('a late JOIN_OK after leaving does not bring you back in', () => {
    const left = run({ kind: 'joined' }, { type: 'LEAVE_START' }, { type: 'LEAVE_OK' });
    expect(nextPhase(left, { type: 'JOIN_OK' })).toBe(left);
  });

  it('cannot leave and end at the same time', () => {
    const leaving = run({ kind: 'joined' }, { type: 'LEAVE_START' });
    expect(nextPhase(leaving, { type: 'END_START' })).toBe(leaving);
    const ending = run({ kind: 'joined' }, { type: 'END_START' });
    expect(nextPhase(ending, { type: 'LEAVE_START' })).toBe(ending);
  });

  it('failures return to a usable phase', () => {
    expect(run({ kind: 'join' }, { type: 'JOIN_START' }, { type: 'JOIN_FAILED' })).toEqual({ kind: 'join' });
    expect(run({ kind: 'joined' }, { type: 'LEAVE_START' }, { type: 'LEAVE_FAILED' })).toEqual({ kind: 'joined' });
    expect(run({ kind: 'loading' }, { type: 'LOAD_FAILED', message: 'x' }, { type: 'RETRY_LOAD' })).toEqual({ kind: 'loading' });
  });

  it('a lost session sends a member back to the join form with a notice', () => {
    expect(run({ kind: 'joined' }, { type: 'SESSION_LOST', notice: 'restart' })).toEqual({ kind: 'join', notice: 'restart' });
    expect(nextPhase({ kind: 'left' }, { type: 'SESSION_LOST', notice: 'x' })).toEqual({ kind: 'left' });
  });
});
