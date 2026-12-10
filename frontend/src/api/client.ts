import { config } from '../config';

export interface ApiOptions {
  method?: 'GET' | 'POST' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
}

/**
 * A failed request. `status` 0 means the request never got an HTTP answer (network down,
 * backend unreachable); `code` is the backend's machine-readable error code when it sent one.
 */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
  }
}

export async function apiFetch<T = unknown>(path: string, opts: ApiOptions = {}): Promise<T> {
  const headers: Record<string, string> = { ...(opts.headers ?? {}) };
  if (opts.body !== undefined) headers['content-type'] = 'application/json';
  let res: Response;
  try {
    res = await fetch(`${config.apiUrl}${path}`, {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
  } catch {
    throw new ApiError('cannot reach the server', 0, 'network');
  }
  let json: (T & { error?: string; code?: string }) | undefined;
  try {
    json = (await res.json()) as T & { error?: string; code?: string };
  } catch {
    json = undefined;
  }
  if (!res.ok) throw new ApiError(json?.error ?? `request failed (${res.status})`, res.status, json?.code);
  return json as T;
}
