import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';

const stops: Array<ReturnType<typeof vi.fn>> = [];
vi.mock('../whep', () => ({
  playWhep: vi.fn(() => {
    const stop = vi.fn();
    stops.push(stop);
    return stop;
  }),
}));

import { playWhep } from '../whep';
import { useTelemetryStore } from '../../store/telemetry.store';
import { VideoTile } from '../VideoTile';
import { DroneDetailPanel } from './DroneDetailPanel';
import { DroneList } from './DroneList';
import { TESTIDS, WORKSPACE_TESTIDS as W, droneFieldTestId, incidentDroneRowTestId } from '../../testids';

const NOW = 1_800_000_000_000;
const up = { socketConnected: true, simulatorConnected: true };

const gp = (lat: number, at: number) => ({
  position: { latitude: lat, longitude: 8, height: 30, elevation: 590, gps_satellites: 12 },
  speed: { horizontal: 10, vertical: 0 },
  home_position: { latitude: lat, longitude: 8, distance: 0 },
  timestamp: at,
});

function seed() {
  const s = useTelemetryStore.getState();
  s.setDevices([
    { id: 'drone-1', type: 'drone', name: 'Drone 1' },
    { id: 'drone-2', type: 'drone', name: 'Drone 2' },
  ]);
  s.applyPayload('drone-1', 'global_position', gp(47.1, NOW), NOW);
  s.applyPayload('drone-1', 'battery', { percent: 81, voltage: 15 }, NOW);
  s.applyPayload('drone-2', 'global_position', gp(47.2, NOW - 10_000), NOW - 10_000);
  s.applyPayload('drone-2', 'battery', { percent: 22 }, NOW - 10_000);
  s.applyPayload('drone-1', 'video', { enabled: true, url: 'http://v/drone-1/whep' }, NOW);
  s.applyPayload('drone-2', 'video', { enabled: true, url: 'http://v/drone-2/whep' }, NOW);
}

describe('incident workspace: drones', () => {
  beforeEach(() => {
    useTelemetryStore.getState().reset();
    vi.mocked(playWhep).mockClear();
    stops.length = 0;
    seed();
  });
  afterEach(() => useTelemetryStore.getState().reset());

  it('lists each drone with its own freshness, and selecting a row selects that drone id', () => {
    render(<DroneList now={NOW + 500} link={up} />);
    expect(screen.getByTestId(incidentDroneRowTestId('drone-1'))).toHaveAttribute('data-freshness', 'live');
    expect(screen.getByTestId(incidentDroneRowTestId('drone-2'))).toHaveAttribute('data-freshness', 'stale');
    fireEvent.click(screen.getByTestId(incidentDroneRowTestId('drone-2')));
    expect(useTelemetryStore.getState().selectedDeviceId).toBe('drone-2');
  });

  it('shows the selected drone’s own values, and marks old values as last known instead of current', () => {
    const { rerender } = render(<DroneDetailPanel now={NOW + 500} link={up} />);
    expect(screen.getByTestId(W.droneDetail)).toHaveAttribute('data-drone-id', 'drone-1');
    expect(screen.getByTestId(droneFieldTestId('battery'))).toHaveTextContent('81 %');
    expect(screen.getByTestId(droneFieldTestId('battery'))).toHaveAttribute('data-freshness', 'live');
    expect(screen.getByTestId(droneFieldTestId('latitude'))).toHaveTextContent('47.100000');

    act(() => useTelemetryStore.getState().select('drone-2'));
    rerender(<DroneDetailPanel now={NOW + 500} link={up} />);
    expect(screen.getByTestId(W.droneDetail)).toHaveAttribute('data-drone-id', 'drone-2');
    expect(screen.getByTestId(W.droneDetailFreshness)).toHaveAttribute('data-freshness', 'stale');
    const battery = screen.getByTestId(droneFieldTestId('battery'));
    expect(battery).toHaveTextContent('22 %');
    expect(battery).toHaveTextContent('last known');
    expect(battery).toHaveClass('value-old');
  });

  it('turns live values into "last known" as time passes with no new data', () => {
    const { rerender } = render(<DroneDetailPanel now={NOW + 1000} link={up} />);
    expect(screen.getByTestId(W.droneDetailFreshness)).toHaveAttribute('data-freshness', 'live');
    rerender(<DroneDetailPanel now={NOW + 3000} link={up} />);
    expect(screen.getByTestId(W.droneDetailFreshness)).toHaveAttribute('data-freshness', 'delayed');
    rerender(<DroneDetailPanel now={NOW + 6000} link={up} />);
    expect(screen.getByTestId(W.droneDetailFreshness)).toHaveAttribute('data-freshness', 'stale');
    expect(screen.getByTestId(droneFieldTestId('battery'))).toHaveTextContent('last known');
  });

  it('says disconnected when the socket is down, even for recent data', () => {
    render(<DroneDetailPanel now={NOW + 100} link={{ socketConnected: false, simulatorConnected: true }} />);
    expect(screen.getByTestId(W.droneDetailFreshness)).toHaveAttribute('data-freshness', 'offline');
    expect(screen.getByTestId(droneFieldTestId('battery'))).toHaveTextContent('last known');
  });

  it('tolerates renamed and added fields: missing shows "unavailable", new ones are listed', () => {
    // The simulator renames `percent` and adds a sensor nobody coded for.
    act(() => useTelemetryStore.getState().applyPayload('drone-1', 'battery', { charge_pct: 80, cell_temp_c: 31 }, NOW));
    render(<DroneDetailPanel now={NOW + 100} link={up} />);
    expect(screen.getByTestId(droneFieldTestId('battery'))).toHaveTextContent('unavailable');
    const all = screen.getByTestId(W.droneAllFields);
    expect(within(all).getByText('charge_pct')).toBeInTheDocument();
    expect(within(all).getByText('cell_temp_c')).toBeInTheDocument();
  });

  it('shows an empty state when no drone is selected', () => {
    act(() => useTelemetryStore.getState().setDevices([]));
    render(<DroneDetailPanel now={NOW} link={up} />);
    expect(screen.getByTestId(W.droneDetailEmpty)).toBeInTheDocument();
  });
});

describe('incident workspace: video identity', () => {
  beforeEach(() => {
    useTelemetryStore.getState().reset();
    vi.mocked(playWhep).mockClear();
    stops.length = 0;
    seed();
  });

  it('switching drones stops the old stream and plays the new drone’s stream', () => {
    render(<VideoTile detectFrozen />);
    const player = () => screen.getByTestId(TESTIDS.videoPlayer);
    expect(player()).toHaveAttribute('data-drone-id', 'drone-1');
    expect(player()).toHaveAttribute('data-stream-url', 'http://v/drone-1/whep');
    expect(vi.mocked(playWhep)).toHaveBeenLastCalledWith('http://v/drone-1/whep', expect.anything(), expect.any(Function));

    act(() => useTelemetryStore.getState().select('drone-2'));
    expect(player()).toHaveAttribute('data-drone-id', 'drone-2');
    expect(player()).toHaveAttribute('data-stream-url', 'http://v/drone-2/whep');
    expect(vi.mocked(playWhep)).toHaveBeenLastCalledWith('http://v/drone-2/whep', expect.anything(), expect.any(Function));
    expect(stops[0]).toHaveBeenCalledTimes(1); // drone-1's stream was torn down
    expect(vi.mocked(playWhep)).toHaveBeenCalledTimes(2);
  });

  it('shows "off" for a drone whose video is disabled', () => {
    act(() => useTelemetryStore.getState().applyPayload('drone-2', 'video', { enabled: false, url: null }));
    act(() => useTelemetryStore.getState().select('drone-2'));
    render(<VideoTile detectFrozen />);
    expect(screen.getByTestId(TESTIDS.videoState)).toHaveTextContent('off');
    expect(screen.getByTestId(TESTIDS.videoPlayer)).toHaveAttribute('data-drone-id', 'drone-2');
  });
});
