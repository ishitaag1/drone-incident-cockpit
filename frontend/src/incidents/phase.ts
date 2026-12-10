/**
 * The incident page's lifecycle as an explicit state machine. Every user action and every
 * server answer is an action; `nextPhase` only accepts it from the phases where it makes
 * sense and ignores it otherwise. That is what stops, for example, a late "join succeeded"
 * answer from overriding a later "leave", or a second Leave click from running twice.
 */
export type Phase =
  | { kind: 'loading' }
  | { kind: 'not_found' }
  /** Not a member: show the join form. `notice` explains why (left, session expired …). */
  | { kind: 'join'; notice?: string }
  | { kind: 'joining' }
  | { kind: 'joined' }
  | { kind: 'leaving' }
  | { kind: 'ending' }
  | { kind: 'left' }
  /** Took part but left before it ended: read-only record of an ended incident. */
  | { kind: 'review' }
  | { kind: 'load_error'; message: string };

export type PhaseAction =
  | { type: 'LOADED_MEMBER' }
  | { type: 'LOADED_GUEST'; notice?: string }
  | { type: 'LOADED_REVIEW' }
  | { type: 'NOT_FOUND' }
  | { type: 'LOAD_FAILED'; message: string }
  | { type: 'RETRY_LOAD' }
  | { type: 'JOIN_START' }
  | { type: 'JOIN_OK' }
  | { type: 'JOIN_FAILED' }
  | { type: 'LEAVE_START' }
  | { type: 'LEAVE_OK' }
  | { type: 'LEAVE_FAILED' }
  | { type: 'END_START' }
  | { type: 'END_DONE' }
  | { type: 'SESSION_LOST'; notice: string }
  | { type: 'REJOIN' };

type Kind = Phase['kind'];

/** Which phases each action is allowed from. Anything else is ignored. */
const ALLOWED: Record<PhaseAction['type'], readonly Kind[]> = {
  LOADED_MEMBER: ['loading'],
  LOADED_GUEST: ['loading'],
  LOADED_REVIEW: ['loading'],
  NOT_FOUND: ['loading'],
  LOAD_FAILED: ['loading'],
  RETRY_LOAD: ['load_error'],
  JOIN_START: ['join'],
  JOIN_OK: ['joining'],
  JOIN_FAILED: ['joining'],
  LEAVE_START: ['joined'],
  LEAVE_OK: ['leaving'],
  LEAVE_FAILED: ['leaving'],
  END_START: ['joined'],
  END_DONE: ['ending'],
  SESSION_LOST: ['joined', 'leaving', 'ending'],
  REJOIN: ['left'],
};

export function nextPhase(current: Phase, action: PhaseAction): Phase {
  if (!ALLOWED[action.type].includes(current.kind)) return current;
  switch (action.type) {
    case 'LOADED_MEMBER':
    case 'JOIN_OK':
    case 'LEAVE_FAILED':
    case 'END_DONE':
      return { kind: 'joined' };
    case 'LOADED_GUEST':
      return { kind: 'join', notice: action.notice };
    case 'LOADED_REVIEW':
      return { kind: 'review' };
    case 'NOT_FOUND':
      return { kind: 'not_found' };
    case 'LOAD_FAILED':
      return { kind: 'load_error', message: action.message };
    case 'RETRY_LOAD':
      return { kind: 'loading' };
    case 'JOIN_START':
      return { kind: 'joining' };
    case 'JOIN_FAILED':
      return { kind: 'join' };
    case 'LEAVE_START':
      return { kind: 'leaving' };
    case 'LEAVE_OK':
      return { kind: 'left' };
    case 'END_START':
      return { kind: 'ending' };
    case 'SESSION_LOST':
      return { kind: 'join', notice: action.notice };
    case 'REJOIN':
      return { kind: 'join' };
  }
}
