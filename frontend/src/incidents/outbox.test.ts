import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';

vi.mock('./api', () => ({
  incidentApi: { postMessage: vi.fn(), addMarker: vi.fn() },
}));

import { incidentApi } from './api';
import { AUTO_RETRY_DELAYS_MS, useOutbox } from './outbox';

const cred = { incidentId: 'inc-1', token: 't' };
const post = vi.mocked(incidentApi.postMessage);
const mark = vi.mocked(incidentApi.addMarker);
const flush = (ms = 0) => vi.advanceTimersByTimeAsync(ms);
/** Long enough for every automatic retry to have run. */
const AFTER_AUTO_RETRIES = AUTO_RETRY_DELAYS_MS.reduce((a, b) => a + b, 0) + 10;
const msg = (id: string) => ({ id, incidentId: 'inc-1', authorId: 'p-1', text: 'hi', to: 'all' as const, createdAt: 1 });

describe('outbox', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useOutbox.getState().clear();
    post.mockReset();
    mark.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it('goes sending → accepted, and is dropped once the item is in the incident log', async () => {
    post.mockResolvedValue(msg('msg-1'));
    const opId = useOutbox.getState().submit(cred, { kind: 'message', body: { text: 'hi', to: 'all' } });
    expect(useOutbox.getState().entries[0]).toMatchObject({ opId, status: 'sending' });
    expect(post).toHaveBeenCalledWith('inc-1', 't', { text: 'hi', to: 'all', opId });
    await flush();
    expect(useOutbox.getState().entries[0]).toMatchObject({ status: 'accepted', resultId: 'msg-1' });

    useOutbox.getState().reconcile('inc-1', new Set(['something-else']));
    expect(useOutbox.getState().entries).toHaveLength(1);
    useOutbox.getState().reconcile('inc-1', new Set(['msg-1']));
    expect(useOutbox.getState().entries).toHaveLength(0);
  });

  it('a network failure is retried quietly with the same opId, then shown as failed with Retry', async () => {
    post.mockRejectedValue(new ApiError('cannot reach the server', 0, 'network'));
    const opId = useOutbox.getState().submit(cred, { kind: 'message', body: { text: 'hi' } });
    await flush();
    expect(useOutbox.getState().entries[0]).toMatchObject({ status: 'sending' }); // not "failed" yet
    await flush(AFTER_AUTO_RETRIES);
    expect(post).toHaveBeenCalledTimes(1 + AUTO_RETRY_DELAYS_MS.length);
    expect(new Set(post.mock.calls.map((c) => c[2].opId))).toEqual(new Set([opId]));
    expect(useOutbox.getState().entries[0]).toMatchObject({ status: 'failed', retryable: true, error: 'cannot reach the server' });

    post.mockReset();
    post.mockResolvedValue(msg('msg-7'));
    useOutbox.getState().retry(cred, opId);
    useOutbox.getState().retry(cred, opId); // double click on Retry
    await flush();
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0][2]).toMatchObject({ opId });
    expect(useOutbox.getState().entries[0]).toMatchObject({ status: 'accepted', resultId: 'msg-7' });
  });

  it('settles a lost reply (server stored it, response never arrived) on the first automatic retry', async () => {
    // The server stored msg-3, but the browser saw a network error; the retry returns the same item.
    post.mockRejectedValueOnce(new ApiError('cannot reach the server', 0, 'network')).mockResolvedValueOnce(msg('msg-3'));
    useOutbox.getState().submit(cred, { kind: 'message', body: { text: 'hi' } });
    await flush();
    expect(useOutbox.getState().entries[0].status).toBe('sending');
    await flush(AUTO_RETRY_DELAYS_MS[0]);
    expect(useOutbox.getState().entries[0]).toMatchObject({ status: 'accepted', resultId: 'msg-3' });
    useOutbox.getState().reconcile('inc-1', new Set(['msg-3']));
    expect(useOutbox.getState().entries).toHaveLength(0);
  });

  it('a refusal (e.g. incident ended) is not retryable', async () => {
    mark.mockRejectedValue(new ApiError('incident has ended', 409, 'incident_ended'));
    useOutbox.getState().submit(cred, { kind: 'marker', body: { location: { latitude: 1, longitude: 2 } } });
    await flush();
    expect(useOutbox.getState().entries[0]).toMatchObject({ kind: 'marker', status: 'failed', retryable: false });
    useOutbox.getState().retryAll(cred);
    await flush();
    expect(mark).toHaveBeenCalledTimes(1);
  });

  it('after a reconnect retries only this incident’s retryable failures', async () => {
    post.mockRejectedValue(new ApiError('down', 503));
    useOutbox.getState().submit(cred, { kind: 'message', body: { text: 'a' } });
    useOutbox.getState().submit({ incidentId: 'inc-2', token: 'u' }, { kind: 'message', body: { text: 'b' } });
    await flush(AFTER_AUTO_RETRIES);
    post.mockReset();
    post.mockResolvedValue(msg('msg-9'));
    useOutbox.getState().retryAll(cred);
    await flush();
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0][0]).toBe('inc-1');
  });

  it('discarding cancels a pending automatic retry', async () => {
    post.mockRejectedValue(new ApiError('down', 0, 'network'));
    const opId = useOutbox.getState().submit(cred, { kind: 'message', body: { text: 'x' } });
    await flush();
    useOutbox.getState().dismiss(opId);
    await flush(AFTER_AUTO_RETRIES);
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('an accepted entry is never sent again', async () => {
    post.mockResolvedValue(msg('msg-1'));
    const opId = useOutbox.getState().submit(cred, { kind: 'message', body: { text: 'hi' } });
    await flush();
    useOutbox.getState().retry(cred, opId);
    await flush();
    expect(post).toHaveBeenCalledTimes(1);
  });
});
