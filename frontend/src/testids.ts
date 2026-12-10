export const TESTIDS = {
  socketStatus: 'socket-status',
  mapCanvas: 'map-canvas',
  mapViewToggle: 'map-view-toggle',
  mapView2d: 'map-view-2d',
  mapView3d: 'map-view-3d',
  telemetryBattery: 'telemetry-battery',
  telemetryAltRlt: 'telemetry-alt-rlt',
  telemetryAltAgl: 'telemetry-alt-agl',
  telemetryAltAsl: 'telemetry-alt-asl',
  telemetryHSpeed: 'telemetry-hspeed',
  telemetryVSpeed: 'telemetry-vspeed',
  telemetryWind: 'telemetry-wind',
  telemetryHomeDistance: 'telemetry-home-distance',
  telemetryHeading: 'telemetry-heading',
  statusFlight: 'status-flight',
  videoPlayer: 'video-player',
  videoState: 'video-state',
  alertToast: 'alert-toast',
} as const;

export const deviceRowTestId = (id: string) => `device-row-${id}`;

/** Live Incident Response pages. */
export const INCIDENT_TESTIDS = {
  navIncidents: 'nav-incidents',
  // lobby
  lobbyLoading: 'incident-lobby-loading',
  lobbyEmpty: 'incident-lobby-empty',
  lobbyError: 'incident-lobby-error',
  lobbyList: 'incident-lobby-list',
  startForm: 'incident-start-form',
  startTitle: 'incident-start-title',
  startName: 'incident-start-name',
  startSubmit: 'incident-start-submit',
  startError: 'incident-start-error',
  startRetry: 'incident-start-retry',
  // incident page
  pageLoading: 'incident-loading',
  notFound: 'incident-not-found',
  loadError: 'incident-load-error',
  title: 'incident-title',
  status: 'incident-status',
  syncStatus: 'incident-sync-status',
  notice: 'incident-notice',
  joinForm: 'join-form',
  joinName: 'join-name',
  joinSubmit: 'join-submit',
  joinError: 'join-error',
  joinRetry: 'join-retry',
  me: 'incident-me',
  participantList: 'participant-list',
  participantCount: 'participant-count',
  leave: 'incident-leave',
  end: 'incident-end',
  endConfirm: 'incident-end-confirm',
  endCancel: 'incident-end-cancel',
  actionError: 'incident-action-error',
  endedBanner: 'incident-ended',
  leftPanel: 'incident-left',
  rejoin: 'incident-rejoin',
} as const;

/** Shared incident workspace: drones, freshness, map and video. */
export const WORKSPACE_TESTIDS = {
  workspace: 'incident-workspace',
  droneList: 'incident-drone-list',
  droneDetail: 'drone-detail',
  droneDetailName: 'drone-detail-name',
  droneDetailFreshness: 'drone-detail-freshness',
  droneDetailUpdated: 'drone-detail-updated',
  droneDetailEmpty: 'drone-detail-empty',
  droneAllFields: 'drone-all-fields',
  linkWarning: 'telemetry-link-warning',
  map: 'incident-map',
} as const;

/** Collaboration: chat and markers. */
export const CHAT_TESTIDS = {
  panel: 'chat-panel',
  list: 'chat-list',
  empty: 'chat-empty',
  pending: 'chat-pending',
  retry: 'chat-retry',
  dismiss: 'chat-dismiss',
  form: 'chat-form',
  input: 'chat-input',
  send: 'chat-send',
  toAll: 'chat-to-all',
  /** + participant id */
  toPrefix: 'chat-to-',
} as const;

export const MARKER_TESTIDS = {
  panel: 'marker-panel',
  list: 'marker-list',
  empty: 'marker-empty',
  place: 'marker-place',
  cancel: 'marker-cancel',
  placingHint: 'marker-placing-hint',
  form: 'marker-form',
  label: 'marker-label',
  send: 'marker-send',
  pending: 'marker-pending',
  retry: 'marker-retry',
  dismiss: 'marker-dismiss',
} as const;

export const chatMessageTestId = (id: string) => `chat-msg-${id}`;
export const markerRowTestId = (id: string) => `marker-row-${id}`;

export const incidentDroneRowTestId = (id: string) => `incident-drone-row-${id}`;
export const droneFieldTestId = (key: string) => `drone-field-${key}`;

export const incidentRowTestId = (id: string) => `incident-row-${id}`;
export const participantRowTestId = (id: string) => `participant-row-${id}`;

/** Incident history / timeline (Prompt 8). */
export const TIMELINE_TESTIDS = {
  panel: 'timeline-panel',
  list: 'timeline-list',
  count: 'timeline-count',
  loading: 'timeline-loading',
  empty: 'timeline-empty',
  error: 'timeline-error',
  retry: 'timeline-retry',
  scope: 'timeline-scope',
  reviewBanner: 'incident-review-banner',
} as const;

export const timelineEventTestId = (seq: number) => `timeline-event-${seq}`;
