# E2E run summary

- **Overall:** FAILED
- **Started:** 2026-12-10T22:15:45.885Z · **Duration:** 638.1 s
- **App:** http://localhost:4010 · **API:** http://localhost:4000 · **Browser:** chrome
- **Health at start:** {"status":"ok","simulator":"connected","video":"up","uptime":7}

| Level | Passed | Failed | Skipped (blocked) |
|---|---|---|---|
| level-1 | 14 | 0 | 0 |
| level-2 | 8 | 2 | 0 |
| level-3 | 11 | 5 | 1 |

## Tests

| Level | Test | Result | Time | Notes |
|---|---|---|---|---|
| level-1 | L1 · controls and validation › joining with an empty name is refused and adds nobody @B-02 | PASS | 14.8 s |  |
| level-1 | L1 · controls and validation › chat send is disabled for an empty message and enabled once there is text @B-12 | PASS | 5.3 s |  |
| level-1 | L1 · controls and validation › placing a marker can be cancelled and leaves nothing behind @B-11 | PASS | 4.5 s |  |
| level-1 | L1 · controls and validation › End needs a confirmation; cancelling keeps the incident active @B-04 | PASS | 4.4 s |  |
| level-1 | L1 · controls and validation › an incident id that does not exist shows a clear "not found" page @B-02 | PASS | 0.7 s |  |
| level-1 | one responder runs an incident from start to review @B-01 @B-08 @B-11 @B-12 @B-04 @B-16 | PASS | 6.0 s |  |
| level-1 | L1 · starting an incident › a user starts an incident and lands in it as its only participant @B-01 @B-07 | PASS | 2.6 s |  |
| level-1 | L1 · starting an incident › the start form refuses empty input and creates nothing @B-01 | PASS | 1.2 s |  |
| level-1 | the incident workspace is usable at desktop 1440×900 @B-18 | PASS | 6.3 s |  |
| level-1 | the incident workspace is usable at laptop 1280×800 @B-18 | PASS | 5.9 s |  |
| level-1 | the incident workspace is usable at tablet landscape 1024×768 @B-18 | PASS | 5.3 s |  |
| level-1 | the incident workspace is usable at tablet portrait 768×1024 @B-18 | PASS | 5.4 s |  |
| level-1 | L1 · status indicators on a healthy system › the workspace shows incident, connection, drones, map and video as healthy @B-07 @B-09 | PASS | 6.5 s |  |
| level-1 | L1 · status indicators on a healthy system › the original cockpit still shows socket connected, four drones and live video @B-22 | PASS | 3.3 s |  |
| level-2 | what Ben sees matches the server record, item for item @B-01 @B-11 @B-12 @B-14 | FAIL | 29.7 s | `Error: expect(locator).toHaveCount(expected) failed` · evidence: reports\artifacts\api-data-consistency-what--0fd69-or-item-B-01-B-11-B-12-B-14-level-2\test-failed-1.png, reports\artifacts\api-data-consistency-what--0fd69-or-item-B-01-B-11-B-12-B-14-level-2\test-failed-2.png, reports\artifacts\api-data-consistency-what--0fd69-or-item-B-01-B-11-B-12-B-14-level-2\error-context.md, reports\artifacts\api-data-consistency-what--0fd69-or-item-B-01-B-11-B-12-B-14-level-2\trace.zip |
| level-2 | L2 · map positions against the simulator › every drone is drawn where the simulator has it, including one in flight @B-06 @S-01 | PASS | 25.5 s |  |
| level-2 | L2 · map positions against the simulator › a marker is drawn exactly where it is stored, for its author and for others @B-11 | FAIL | 16.7 s | `Error: expect(received).toBe(expected) // Object.is equality` · evidence: reports\artifacts\map-geospatial-L2-·-map-po-5e9d3--author-and-for-others-B-11-level-2\test-failed-2.png, reports\artifacts\map-geospatial-L2-·-map-po-5e9d3--author-and-for-others-B-11-level-2\test-failed-1.png, reports\artifacts\map-geospatial-L2-·-map-po-5e9d3--author-and-for-others-B-11-level-2\error-context.md, reports\artifacts\map-geospatial-L2-·-map-po-5e9d3--author-and-for-others-B-11-level-2\trace.zip |
| level-2 | L2 · telemetry › each drone’s panel shows that drone’s own values @B-08 | PASS | 9.3 s |  |
| level-2 | L2 · telemetry › when updates stop arriving, drones go delayed then stale, values marked last known, then recover @B-09 @B-17 | PASS | 10.9 s |  |
| level-2 | L2 · telemetry › when the simulator goes offline, drones show disconnected with a warning, then recover @B-09 | PASS | 4.4 s |  |
| level-2 | L2 · telemetry › an older update arriving late never replaces a newer one @B-09 | PASS | 4.9 s |  |
| level-2 | L2 · telemetry › missing, renamed and extra telemetry fields are shown honestly and break nothing @B-23 | PASS | 6.9 s |  |
| level-2 | L2 · video › selecting a drone switches the actual stream, not just the label @B-08 | PASS | 7.2 s |  |
| level-2 | L2 · video › a frozen stream is reported as frozen, not live, and recovers @B-09 @B-17 | PASS | 16.9 s |  |
| level-3 | L3 · usability and accessibility › every visible control has an accessible name, and states are written out, not colour only @B-18 | PASS | 12.2 s |  |
| level-3 | L3 · usability and accessibility › joining and sending a message work from the keyboard alone @B-02 @B-12 | PASS | 7.5 s |  |
| level-3 | the record is complete, ordered, gap-free and correctly attributed for everyone @B-14 @B-21 | FAIL | 40.5 s | `Error: expect(received).toEqual(expected) // deep equality` · evidence: reports\artifacts\audit-history-the-record-i-f5a6a-uted-for-everyone-B-14-B-21-level-3\test-failed-2.png, reports\artifacts\audit-history-the-record-i-f5a6a-uted-for-everyone-B-14-B-21-level-3\test-failed-1.png, reports\artifacts\audit-history-the-record-i-f5a6a-uted-for-everyone-B-14-B-21-level-3\test-failed-3.png, reports\artifacts\audit-history-the-record-i-f5a6a-uted-for-everyone-B-14-B-21-level-3\error-context.md, reports\artifacts\audit-history-the-record-i-f5a6a-uted-for-everyone-B-14-B-21-level-3\trace.zip |
| level-3 | chat, private messages and markers reach exactly the right people, once, in one order @B-11 @B-12 @B-13 | FAIL | 90.9 s | `Error: expect(locator).toHaveCount(expected) failed` · evidence: reports\artifacts\collaboration-chat-private-817ec-in-one-order-B-11-B-12-B-13-level-3\test-failed-1.png, reports\artifacts\collaboration-chat-private-817ec-in-one-order-B-11-B-12-B-13-level-3\test-failed-4.png, reports\artifacts\collaboration-chat-private-817ec-in-one-order-B-11-B-12-B-13-level-3\test-failed-2.png, reports\artifacts\collaboration-chat-private-817ec-in-one-order-B-11-B-12-B-13-level-3\test-failed-3.png, reports\artifacts\collaboration-chat-private-817ec-in-one-order-B-11-B-12-B-13-level-3\error-context.md, reports\artifacts\collaboration-chat-private-817ec-in-one-order-B-11-B-12-B-13-level-3\trace.zip |
| level-3 | L3 · joining an incident with two people › a second person joins; both see the same incident and both participants, once each @B-02 @B-05 @B-07 | PASS | 16.5 s |  |
| level-3 | L3 · performance › messages reach the other person quickly, and a burst arrives complete and in order @B-12 | PASS | 20.4 s |  |
| level-3 | L3 · performance › a session left open stays live and does not leak memory @B-09 | PASS | 58.9 s |  |
| level-3 | L3 · state and persistence › refreshing, or leaving the page and coming back, keeps identity, chat, markers and history @B-14 @B-15 | FAIL | 24.5 s | `Error: expect(locator).toHaveCount(expected) failed` · evidence: reports\artifacts\persistence-L3-·-state-and-5c0ea-rkers-and-history-B-14-B-15-level-3\test-failed-1.png, reports\artifacts\persistence-L3-·-state-and-5c0ea-rkers-and-history-B-14-B-15-level-3\test-failed-2.png, reports\artifacts\persistence-L3-·-state-and-5c0ea-rkers-and-history-B-14-B-15-level-3\error-context.md, reports\artifacts\persistence-L3-·-state-and-5c0ea-rkers-and-history-B-14-B-15-level-3\trace.zip |
| level-3 | L3 · state and persistence › someone joining late sees what happened before they arrived, except private messages @B-15 | FAIL | 27.7 s | `Error: expect(locator).toHaveCount(expected) failed` · evidence: reports\artifacts\persistence-L3-·-state-and-aa1d1-xcept-private-messages-B-15-level-3\test-failed-2.png, reports\artifacts\persistence-L3-·-state-and-aa1d1-xcept-private-messages-B-15-level-3\test-failed-1.png, reports\artifacts\persistence-L3-·-state-and-aa1d1-xcept-private-messages-B-15-level-3\error-context.md, reports\artifacts\persistence-L3-·-state-and-aa1d1-xcept-private-messages-B-15-level-3\trace.zip |
| level-3 | L3 · state and persistence › history survives a backend restart (opt-in: E2E_ALLOW_RESTART=1) @B-14 @B-21 | BLOCKED/SKIPPED | 0.0 s |  |
| level-3 | L3 · recovery › after the server kicks every connection, both reconnect and miss nothing @B-19 | FAIL | 28.6 s | `Error: expect(locator).toHaveCount(expected) failed` · evidence: reports\artifacts\recovery-L3-·-recovery-aft-06032-nnect-and-miss-nothing-B-19-level-3\test-failed-2.png, reports\artifacts\recovery-L3-·-recovery-aft-06032-nnect-and-miss-nothing-B-19-level-3\test-failed-1.png, reports\artifacts\recovery-L3-·-recovery-aft-06032-nnect-and-miss-nothing-B-19-level-3\error-context.md, reports\artifacts\recovery-L3-·-recovery-aft-06032-nnect-and-miss-nothing-B-19-level-3\trace.zip |
| level-3 | L3 · recovery › a person who loses their network catches up on everything when it returns, exactly once @B-19 @B-15 | PASS | 21.3 s |  |
| level-3 | L3 · recovery › if the map cannot load, the rest of the incident page still works @B-19 @B-07 | PASS | 10.4 s |  |
| level-3 | L3 · security and permissions › without joining you see nothing of an incident, and its API refuses you @B-20 | PASS | 5.4 s |  |
| level-3 | L3 · security and permissions › a token for one incident opens nothing in another @B-20 | PASS | 14.0 s |  |
| level-3 | L3 · security and permissions › after leaving, a person can no longer post @B-03 @B-20 | PASS | 8.7 s |  |
| level-3 | L3 · security and permissions › once ended, nobody can post and the page is read-only for everyone @B-04 @B-16 | PASS | 9.2 s |  |

Machine-readable: `reports/results.json` · Full report with traces: `npx playwright show-report reports/html`
