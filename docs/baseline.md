# Baseline: starter kit before any incident-response work

Recorded 2026-12-10 against commit `16db625`, before any Live Incident Response code.
Everything below was observed on the running stack, not copied from the docs.

> Note: this is not the pristine upstream starter. Commit `16db625` (on top of the
> upstream base `6339053`) already changes the map (2D/3D toggle, terrain height
> labels) and the simulator (`land` now returns to the dock before descending).

## Environment

| Item | Observed |
|---|---|
| OS | Windows 11 Enterprise |
| Docker | Docker Desktop, Compose v5.8.1, WSL2 kernel 6.18.58.1, 8 CPUs, ~3.7 GB RAM to Docker |
| WSL | `docker-desktop` distro, version 2, running |
| Git remote | `origin` = `github.com/ishitaag1/drone-incident-cockpit` |
| Node (host) | v24.18.1. Repo expects Node 20; host `node_modules` not installed |

## Startup steps (Windows PowerShell)

Run each command on its own, from the folder that will contain the repo.

```powershell
docker compose version
```
```powershell
git clone https://github.com/FlytBaseAILabs/flytbase-ahc-swe-qa-hackathon.git
```
```powershell
cd flytbase-ahc-swe-qa-hackathon
```
```powershell
docker compose watch
```

Wait for `Watch enabled`, then check in a second terminal:

```powershell
docker compose ps
```
```powershell
Invoke-RestMethod http://localhost:4000/api/health
```

(`curl` in Windows PowerShell 5.1 is `Invoke-WebRequest`; use `curl.exe` or `Invoke-RestMethod`.)

## Service status

| Service | State | Host ports |
|---|---|---|
| backend | running (healthy) | 4000 |
| frontend | running, Vite dev target (override file loaded) | 4010 → 5173 |
| simulator | running | none (4100 internal only) |
| video | running | 8889, 8554, 8189 tcp+udp, 9997 on 127.0.0.1 only |

`GET /api/health` → `{"status":"ok","simulator":"connected","video":"up"}`.
TCP ports 4000, 4010, 8889, 8554, 8189 all accept connections. `GET /api/control/fault` → `[]`.

## Baseline checks (from the assignment)

| Expected | Observed | Result |
|---|---|---|
| Top bar says socket connected | `socket connected` | Pass |
| Four drones in list and on map | `drone-1`..`drone-4` rows, each with a dock; four drone markers on map | Pass |
| Telemetry shows numbers | Battery 100 %, ASL 560.0 m, heading 47° etc. | Pass |
| Video tile says live | `live`, 1280x720, `currentTime` advancing | Pass |
| Control panel loads | `sim: connected`, `video: up`, Simulator/Add drone/Drones/Faults/Log sections | Pass |

Screenshots: [cockpit](baseline/cockpit.jpg), [control panel](baseline/control-panel.jpg).

## Control panel exercise

| Action | How | Observed in cockpit |
|---|---|---|
| Take off Drone 1 | Control panel button | `taking_off`, climbs ~3 m/s to 30.0 m in ~10 s, then `in_flight` at 10.0 m/s; "taking off" toast |
| Land Drone 1 | Control panel button | `landing`; flies back to the dock at 10 m/s, slows to 2.0 m/s inside 30 m, then descends; ends `standby` |
| `video-freeze` drone-1, 8 s | `POST /api/control/fault` | Label stayed `live` ~7 s, then `reconnecting`, then `live` again at ~9 s |
| `socket-kick` | `POST /api/control/fault` | Badge `socket reconnecting` → `socket connected` within ~1 s |
| Add drone "Baseline Scout" | `POST /api/control/drones` | `drone-5` row appeared after reconnect; its video is `off` |
| Remove drone-5 | `DELETE /api/control/drones/drone-5` | Row removed |

### Resetting to a clean state

```powershell
Invoke-RestMethod -Method Delete http://localhost:4000/api/control/fault
```
```powershell
Invoke-RestMethod -Method Post http://localhost:4000/api/control/sim -ContentType 'application/json' -Body '{"action":"reset"}'
```
```powershell
Invoke-RestMethod -Method Post http://localhost:4000/api/control/sim -ContentType 'application/json' -Body '{"action":"start"}'
```

`reset` stops the simulator, so `start` is needed afterwards. Removed drones are not restored
by `reset`, and added drones stay; only a backend+simulator restart restores the boot set.
The control panel equivalent is **Clear all faults** (inside the collapsed Faults section), then
**Reset** and **Start**. After this run: four drones, no faults, simulator running.

## Known issues and observations

1. **Frozen video still labelled live for ~7 s.** During `video-freeze` the `<video>` element's
   `currentTime` kept advancing, so the 4 s stall check in `whep.ts` did not fire. The label only
   changed once the WebRTC connection dropped. A real candidate for "a dropped stream still looks live".
2. **Cesium World Terrain returns 401.** Two `api.cesium.com/v1/assets/1/endpoint` calls fail with
   the bundled token, so the map uses the documented flat fallback. Setting `CESIUM_ION_TOKEN` would fix it.
3. **Height labels overlap.** The four drones sit 150 m apart, so their "… m ASL" map labels overlap
   and are hard to read at the default zoom.
4. **README is out of date on landing.** It says Land brings the drone "down where it is"; since
   `16db625` it returns to the dock first.
5. **Drones added at runtime get no video.** Video autostart only runs at backend boot; a new drone
   shows `off` until **Start all video** or `POST /api/control/video` is used.
6. **Expected video log errors.** `Broken pipe` / `End of file` / `461 Unsupported Transport` in the
   video logs coincide with the freeze fault removing and re-adding the stream path.
7. **Unit tests not run.** `npm test` needs `npm install` on the host (Node 20 expected, v24 present).
8. **Map tiles need internet.**
