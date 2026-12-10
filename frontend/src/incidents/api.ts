import { PARTICIPANT_TOKEN_HEADER } from '@cockpit/protocol';
import type {
  AddMarkerRequest,
  ChatMessage,
  MapMarker,
  PostMessageRequest,
  Incident,
  IncidentEvent,
  IncidentSnapshot,
  IncidentSummary,
  JoinIncidentRequest,
  JoinIncidentResponse,
  StartIncidentRequest,
} from '@cockpit/protocol';
import { apiFetch } from '../api/client';

const auth = (token: string) => ({ [PARTICIPANT_TOKEN_HEADER]: token });

/** Thin typed wrappers over `/api/incidents`. All throw `ApiError` on failure. */
export const incidentApi = {
  list: () => apiFetch<{ incidents: IncidentSummary[] }>('/api/incidents').then((r) => r.incidents),
  start: (body: StartIncidentRequest) => apiFetch<JoinIncidentResponse>('/api/incidents', { method: 'POST', body }),
  join: (id: string, body: JoinIncidentRequest) =>
    apiFetch<JoinIncidentResponse>(`/api/incidents/${encodeURIComponent(id)}/join`, { method: 'POST', body }),
  snapshot: (id: string, token: string) =>
    apiFetch<IncidentSnapshot>(`/api/incidents/${encodeURIComponent(id)}`, { headers: auth(token) }),
  events: (id: string, token: string, after: number) =>
    apiFetch<{ events: IncidentEvent[] }>(`/api/incidents/${encodeURIComponent(id)}/events?after=${after}`, { headers: auth(token) }).then(
      (r) => r.events,
    ),
  leave: (id: string, token: string) =>
    apiFetch<{ ok: true }>(`/api/incidents/${encodeURIComponent(id)}/leave`, { method: 'POST', headers: auth(token) }),
  addMarker: (id: string, token: string, body: AddMarkerRequest) =>
    apiFetch<{ marker: MapMarker }>(`/api/incidents/${encodeURIComponent(id)}/markers`, { method: 'POST', headers: auth(token), body }).then(
      (r) => r.marker,
    ),
  postMessage: (id: string, token: string, body: PostMessageRequest) =>
    apiFetch<{ message: ChatMessage }>(`/api/incidents/${encodeURIComponent(id)}/messages`, { method: 'POST', headers: auth(token), body }).then(
      (r) => r.message,
    ),
  end: (id: string, token: string) =>
    apiFetch<{ incident: Incident }>(`/api/incidents/${encodeURIComponent(id)}/end`, { method: 'POST', headers: auth(token) }).then(
      (r) => r.incident,
    ),
};
