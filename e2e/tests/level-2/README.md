# Level 2: API and data, map and geospatial, video and media, telemetry

No tests yet: this phase built the harness and the thin vertical slice (Level 1 and Level 3).
Planned here, against ground truth read from the backend:

- Map position of each drone vs. telemetry (`window.__incidentMap.drones()` vs. the telemetry
  stream), including a moving drone.
- Selecting a drone switches the actual video stream (`data-stream-url`, frames advancing).
- Freshness states under `socket-drop`, `socket-delay`, `sim-offline` and `video-freeze` faults.
- Telemetry shown in the detail panel equals the latest payload for that drone.

`npm run test:l2` passes with no tests (`--pass-with-no-tests`) and the summary shows no Level 2 rows.
