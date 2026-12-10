import { Router, type Request, type Response } from 'express';
import { PARTICIPANT_TOKEN_HEADER } from '@cockpit/protocol';
import { IncidentError, type IncidentStore } from './store.js';

/**
 * `/api/incidents/*`. Writes go over HTTP so each one gets a definite answer;
 * live updates go out over the socket (P2). Errors answer `{ error, code }`.
 */
export function incidentRouter(store: IncidentStore): Router {
  const r = Router();

  const handle = (res: Response, fn: () => unknown, status = 200) => {
    try {
      res.status(status).json(fn());
    } catch (e) {
      if (e instanceof IncidentError) return res.status(e.status).json({ error: e.message, code: e.code });
      console.error('[incidents] unexpected error', e);
      res.status(500).json({ error: 'internal error', code: 'internal' });
    }
  };

  const viewer = (req: Request) => store.authenticate(req.params.id, req.get(PARTICIPANT_TOKEN_HEADER));
  const body = (req: Request) => (req.body ?? {}) as Record<string, unknown>;

  r.get('/', (_req, res) => handle(res, () => ({ incidents: store.list() })));

  r.post('/', (req, res) => handle(res, () => store.start(body(req)), 201));

  r.get('/:id', (req, res) => handle(res, () => store.snapshot(req.params.id, viewer(req))));

  r.get('/:id/events', (req, res) =>
    handle(res, () => {
      const raw = req.query.after;
      const after = raw === undefined ? 0 : Number(raw);
      if (!Number.isInteger(after) || after < 0) throw new IncidentError(400, 'invalid_input', 'after must be a non-negative integer');
      return { events: store.events(req.params.id, viewer(req), after) };
    }),
  );

  r.post('/:id/join', (req, res) => handle(res, () => store.join(req.params.id, body(req))));

  r.post('/:id/leave', (req, res) =>
    handle(res, () => {
      store.leave(req.params.id, viewer(req));
      return { ok: true };
    }),
  );

  r.post('/:id/end', (req, res) => handle(res, () => ({ incident: store.end(req.params.id, viewer(req)) })));

  r.post('/:id/markers', (req, res) => handle(res, () => ({ marker: store.addMarker(req.params.id, viewer(req), body(req)) })));

  r.delete('/:id/markers/:markerId', (req, res) =>
    handle(res, () => {
      store.removeMarker(req.params.id, viewer(req), req.params.markerId);
      return { ok: true };
    }),
  );

  r.post('/:id/messages', (req, res) => handle(res, () => ({ message: store.postMessage(req.params.id, viewer(req), body(req)) })));

  return r;
}
