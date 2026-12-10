import { useCallback, useRef, useState } from 'react';
import { ApiError } from '../api/client';
import { defect } from '../defects';
import { newOpId } from './session';

export interface SubmitState {
  pending: boolean;
  error: string | null;
  /** True when the last failure may not have reached the server (network); Retry is safe. */
  retryable: boolean;
}

/**
 * Runs one write at a time and makes repeats harmless.
 *
 * - A ref (not React state) blocks a second call before the button re-renders, so a fast
 *   double-click cannot send two requests.
 * - One `opId` per attempt: a retry after a failure reuses it, so if the first request did
 *   reach the server it answers with the first result instead of acting twice.
 * - `resetOp()` starts a new attempt (call it when the user changes the form).
 */
export function useSubmit<A extends unknown[], T>(fn: (opId: string, ...args: A) => Promise<T>) {
  const inFlight = useRef(false);
  const opId = useRef<string | null>(null);
  const [state, setState] = useState<SubmitState>({ pending: false, error: null, retryable: false });

  const run = useCallback(
    async (...args: A): Promise<T | undefined> => {
      // Injected defect D1: no in-flight guard and a fresh opId per click, so a double-click
      // sends two independent submissions.
      if (inFlight.current && !defect('D1')) return undefined;
      inFlight.current = true;
      if (defect('D1')) opId.current = newOpId();
      opId.current ??= newOpId();
      setState({ pending: true, error: null, retryable: false });
      try {
        const result = await fn(opId.current, ...args);
        opId.current = null;
        setState({ pending: false, error: null, retryable: false });
        return result;
      } catch (e) {
        const err = e instanceof ApiError ? e : new ApiError((e as Error).message, 0, 'network');
        const retryable = err.status === 0 || err.status >= 500;
        if (!retryable) opId.current = null;
        setState({ pending: false, error: err.message, retryable });
        throw err;
      } finally {
        inFlight.current = false;
      }
    },
    [fn],
  );

  const resetOp = useCallback(() => {
    if (!inFlight.current) opId.current = null;
  }, []);

  return { ...state, run, resetOp };
}
