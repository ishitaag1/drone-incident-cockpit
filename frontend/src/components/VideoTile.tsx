import { useEffect, useRef, useState } from 'react';
import { defect } from '../defects';
import { config } from '../config';
import { useTelemetryStore } from '../store/telemetry.store';
import { TESTIDS } from '../testids';
import { playWhep, type WhepState } from './whep';

interface VideoTileProps {
  /**
   * Opt-in: report `frozen` when no new frame has been decoded for `config.freshness.videoStaleMs`,
   * even if the connection is up. The cockpit leaves this off and keeps its original behaviour.
   */
  detectFrozen?: boolean;
}

type FrameWatchVideo = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: () => void) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

/**
 * Calls `onFrame` each time the element presents a new decoded frame. Uses
 * requestVideoFrameCallback where available, otherwise polls the decoded frame count.
 * `currentTime` is not used: it keeps advancing while a WebRTC stream is frozen.
 */
function watchFrames(el: FrameWatchVideo, onFrame: () => void): () => void {
  if (typeof el.requestVideoFrameCallback === 'function') {
    let handle = 0;
    let stopped = false;
    const loop = () => {
      if (stopped) return;
      onFrame();
      handle = el.requestVideoFrameCallback!(loop);
    };
    handle = el.requestVideoFrameCallback(loop);
    return () => {
      stopped = true;
      el.cancelVideoFrameCallback?.(handle);
    };
  }
  let last = -1;
  const t = setInterval(() => {
    const frames = el.getVideoPlaybackQuality?.().totalVideoFrames ?? -1;
    if (frames > last) {
      last = frames;
      if (frames > 0) onFrame();
    }
  }, 250);
  return () => clearInterval(t);
}

export function VideoTile({ detectFrozen = false }: VideoTileProps = {}) {
  const selected = useTelemetryStore((s) => s.selectedDeviceId);
  const devices = useTelemetryStore((s) => s.devices);
  const device = devices.find((d) => d.id === selected);
  const droneId = device?.type === 'drone' ? device.id : device?.droneId;
  const video = useTelemetryStore((s) => (droneId ? s.data[droneId]?.video : undefined));
  const videoRef = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<WhepState>('connecting');
  const [frozen, setFrozen] = useState(false);

  const enabled = video?.enabled === true && !!video.url;

  // Keyed by drone as well as URL: switching drones always tears down the old stream.
  useEffect(() => {
    const el = videoRef.current;
    if (!enabled || !el || !video?.url) return;
    setFrozen(false);
    return playWhep(video.url, el, setState);
  }, [enabled, video?.url, droneId]);

  useEffect(() => {
    const el = videoRef.current as FrameWatchVideo | null;
    if (!detectFrozen || !enabled || !el || state !== 'playing') {
      setFrozen(false);
      return;
    }
    let lastFrameAt = Date.now();
    const stopWatch = watchFrames(el, () => {
      lastFrameAt = Date.now();
    });
    // Injected defect D4: progress judged from the player's clock, which keeps running while
    // a WebRTC stream is frozen, so a frozen picture still reads "live".
    let lastClock = el.currentTime;
    const clockWatch = defect('D4')
      ? setInterval(() => {
          if (el.currentTime !== lastClock) lastFrameAt = Date.now();
          lastClock = el.currentTime;
        }, 250)
      : undefined;
    const check = setInterval(() => setFrozen(Date.now() - lastFrameAt > config.freshness.videoStaleMs), 500);
    return () => {
      stopWatch();
      clearInterval(check);
      if (clockWatch) clearInterval(clockWatch);
    };
  }, [detectFrozen, enabled, state, droneId]);

  const label = !enabled ? 'off' : state === 'playing' ? (frozen ? 'frozen' : 'live') : state;

  return (
    <div className="video-tile">
      <div className="video-header">
        <span>FPV {device?.name ? `· ${device.name}` : ''}</span>
        <span className={`muted video-state video-state-${label}`} data-testid={TESTIDS.videoState}>
          {label}
        </span>
      </div>
      {enabled ? (
        <video
          key={droneId}
          data-testid={TESTIDS.videoPlayer}
          data-state={state}
          data-drone-id={droneId}
          data-stream-url={video?.url ?? ''}
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="video-player"
        />
      ) : (
        <div className="video-placeholder" data-testid={TESTIDS.videoPlayer} data-state="off" data-drone-id={droneId}>
          Video off
        </div>
      )}
    </div>
  );
}
