import { useEffect, useRef, useState } from 'react';
import * as Cesium from 'cesium';
import 'cesium/Build/Cesium/Widgets/widgets.css';
import type { DeviceInfo } from '@cockpit/protocol';
import { config, type MapTerrain, type MapTiles } from '../config';
import { useTelemetryStore, type TelemetryState } from '../store/telemetry.store';
import { finiteOr, validLatLon } from '../telemetry/coords';
import { defect } from '../defects';
import { TESTIDS } from '../testids';

const HOME_FLY_HEIGHT_M = 1500;
const PAN_MIN_HEIGHT_M = 400;

/* Cockpit palette (libs/shared/configs/colors.ts) */
const COLOR_TRACK = Cesium.Color.fromCssColorString('#6D8AD3');

/*
 * Cockpit map assets (apps/cockpit/public/assets), copied into public/assets.
 * Resolved from the app's base URL, not the page: on a nested route such as /incidents/inc-1
 * a bare 'assets/...' resolves to /incidents/assets/..., which returns the HTML page instead.
 */
const asset = (path: string) => `${import.meta.env.BASE_URL}${path}`;
const DOCK_ICON = {
  onlineSelected: asset('assets/docks/online-selected-dock.svg'),
  onlineUnselected: asset('assets/docks/online-unselected-dock.svg'),
  offlineSelected: asset('assets/docks/offline-selected-dock.svg'),
  offlineUnselected: asset('assets/docks/offline-unselected-dock.svg'),
};
const DRONE_MODEL = { selected: asset('assets/models/drone-model.glb'), unselected: asset('assets/models/unSelected-drone.glb') };
/* DEFAULT_DRONE_MODEL_STYLE in libs/shared/map devices-entities-sytles.ts */
const DRONE_MODEL_STYLE = { minimumPixelSize: 86, maximumScale: 300, scale: 1.0 };
const DOCK_SCALE_BY_DISTANCE = new Cesium.NearFarScalar(500, 0.9, 8000, 0.4);
const STALE_AFTER_MS = 5000;
/* Height reference: dotted drop line to the ground plus a height label beside the device. */
const HEIGHT_LINE_MATERIAL = new Cesium.PolylineDashMaterialProperty({
  color: Cesium.Color.WHITE.withAlpha(0.8),
  gapColor: Cesium.Color.TRANSPARENT,
  dashLength: 10,
});
const MIN_HEIGHT_LINE_M = 0.5;
/* Camera pitch for the 2D (top-down) and 3D (oblique) views. */
const PITCH_2D = -Cesium.Math.PI_OVER_TWO;
const PITCH_3D = Cesium.Math.toRadians(-45);
export type MapView = '2d' | '3d';

function dockIcon(online: boolean, selected: boolean): string {
  if (online) return selected ? DOCK_ICON.onlineSelected : DOCK_ICON.onlineUnselected;
  return selected ? DOCK_ICON.offlineSelected : DOCK_ICON.offlineUnselected;
}

function droneOrientation(lon: number, lat: number, alt: number, headingDeg: number): Cesium.Quaternion {
  const position = Cesium.Cartesian3.fromDegrees(lon, lat, alt);
  const hpr = new Cesium.HeadingPitchRoll(Cesium.Math.toRadians(headingDeg), 0, 0);
  return Cesium.Transforms.headingPitchRollQuaternion(position, hpr);
}

function createImageryProvider(kind: MapTiles): Cesium.UrlTemplateImageryProvider {
  if (kind === 'osm') {
    return new Cesium.UrlTemplateImageryProvider({
      url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      credit: '© OpenStreetMap contributors',
    });
  }
  return new Cesium.UrlTemplateImageryProvider({
    url: 'https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
    subdomains: ['0', '1', '2', '3'],
    credit: 'Google',
  });
}

async function applyTerrain(viewer: Cesium.Viewer, kind: MapTerrain): Promise<void> {
  if (kind !== 'world') return;
  try {
    if (config.ionToken) Cesium.Ion.defaultAccessToken = config.ionToken;
    const terrain = await Cesium.createWorldTerrainAsync();
    if (viewer.isDestroyed()) return;
    viewer.scene.terrainProvider = terrain;
    viewer.scene.globe.depthTestAgainstTerrain = true;
    viewer.scene.requestRender();
  } catch (e) {
    // Keep the flat ellipsoid so the map still works offline or without Cesium ion access.
    console.warn('[map] Cesium World Terrain unavailable, using flat terrain', e);
  }
}

/** Ground height (m, ellipsoid) under a point, from the loaded globe tiles; remembers the last value per key. */
function groundHeight(viewer: Cesium.Viewer, cache: Map<string, number>, key: string, lon: number, lat: number): number {
  const h = viewer.scene.globe.getHeight(Cesium.Cartographic.fromDegrees(lon, lat));
  if (h !== undefined && Number.isFinite(h)) cache.set(key, h);
  return cache.get(key) ?? 0;
}

/** Viewer options mirrored from the monorepo's cesium-map-service defaults. */
function viewerOptions(): Cesium.Viewer.ConstructorOptions {
  return {
    animation: false,
    timeline: false,
    homeButton: false,
    infoBox: false,
    sceneModePicker: false,
    navigationHelpButton: false,
    fullscreenButton: false,
    shouldAnimate: false,
    sceneMode: Cesium.SceneMode.SCENE3D,
    selectionIndicator: false,
    useBrowserRecommendedResolution: true,
    baseLayerPicker: false,
    requestRenderMode: true,
    maximumRenderTimeChange: Infinity,
    scene3DOnly: true,
    showRenderLoopErrors: false,
    targetFrameRate: 30,
    geocoder: false,
    orderIndependentTranslucency: false,
    msaaSamples: 1,
    skyAtmosphere: false,
    skyBox: false,
    shadows: false,
    contextOptions: {
      allowTextureFilterAnisotropic: false,
      webgl: { powerPreference: 'high-performance', alpha: false, failIfMajorPerformanceCaveat: false },
    },
    baseLayer: new Cesium.ImageryLayer(createImageryProvider(config.mapTiles)),
  };
}

function tuneScene(viewer: Cesium.Viewer): void {
  const { scene } = viewer;
  scene.terrainProvider = new Cesium.EllipsoidTerrainProvider();
  scene.globe.tileCacheSize = 1000;
  scene.globe.maximumScreenSpaceError = 2;
  scene.highDynamicRange = false;
  scene.fog.enabled = false;
  scene.globe.enableLighting = false;
  scene.globe.showGroundAtmosphere = false;
  if (scene.sun) scene.sun.show = false;
  if (scene.moon) scene.moon.show = false;
  const ctrl = scene.screenSpaceCameraController;
  ctrl.minimumZoomDistance = 20;
  ctrl.maximumZoomDistance = 50000;
  ctrl.enableLook = false;
}

const trackId = (id: string) => `track:${id}`;
const heightLineId = (id: string) => `hline:${id}`;
const heightLabelId = (id: string) => `hlabel:${id}`;
const DERIVED_PREFIXES = ['track:', 'hline:', 'hlabel:'];

/** Device id an entity belongs to (strips track/height-line/height-label prefixes). */
function ownerId(entityId: string): string {
  const prefix = DERIVED_PREFIXES.find((p) => entityId.startsWith(p));
  return prefix ? entityId.slice(prefix.length) : entityId;
}

function formatHeight(m: number): string {
  return `${Math.round(m)} m`;
}

/** Dotted line from `top` straight down to `groundH`, plus a height label beside `top`. Hidden when on the ground. */
function syncHeightReference(
  viewer: Cesium.Viewer,
  deviceId: string,
  lon: number,
  lat: number,
  topH: number,
  groundH: number,
  labelText: string,
): void {
  const line = viewer.entities.getOrCreateEntity(heightLineId(deviceId));
  if (!line.polyline) {
    line.polyline = new Cesium.PolylineGraphics({ width: 1.5, material: HEIGHT_LINE_MATERIAL, arcType: Cesium.ArcType.NONE });
  }
  line.polyline.positions = new Cesium.ConstantProperty(Cesium.Cartesian3.fromDegreesArrayHeights([lon, lat, topH, lon, lat, groundH]));
  line.show = topH - groundH > MIN_HEIGHT_LINE_M;

  const label = viewer.entities.getOrCreateEntity(heightLabelId(deviceId));
  if (!label.label) {
    label.label = new Cesium.LabelGraphics({
      font: '12px Inter, sans-serif',
      fillColor: Cesium.Color.WHITE,
      showBackground: true,
      backgroundColor: Cesium.Color.fromCssColorString('#1e1e20').withAlpha(0.8),
      backgroundPadding: new Cesium.Cartesian2(6, 3),
      horizontalOrigin: Cesium.HorizontalOrigin.LEFT,
      verticalOrigin: Cesium.VerticalOrigin.CENTER,
      pixelOffset: new Cesium.Cartesian2(30, 0),
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
    });
  }
  label.position = new Cesium.ConstantPositionProperty(Cesium.Cartesian3.fromDegrees(lon, lat, topH));
  label.label.text = new Cesium.ConstantProperty(labelText);
}

function panToDevice(viewer: Cesium.Viewer, state: TelemetryState, lastSeq: { current: number }, ground: Map<string, number>): void {
  const req = state.panRequest;
  if (!req || req.seq === lastSeq.current) return;
  lastSeq.current = req.seq;
  const dd = state.data[req.deviceId];
  // Invalid coordinates (FR-3.3: fields may change) are skipped, never handed to Cesium.
  const point = validLatLon(dd?.global_position?.position) ?? validLatLon(dd?.dock?.dock_location);
  const target = point ? { lon: point.longitude, lat: point.latitude } : null;
  if (!target) return;
  const groundH = groundHeight(viewer, ground, `pan:${req.deviceId}`, target.lon, target.lat);
  const height = Math.max(viewer.camera.positionCartographic.height, groundH + PAN_MIN_HEIGHT_M);
  viewer.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(target.lon, target.lat, height),
    orientation: { heading: 0, pitch: -Cesium.Math.PI_OVER_TWO, roll: 0 },
    duration: 0.8,
  });
}

/** Optional per-drone label decoration (incident workspace only; the cockpit passes nothing). */
export type DroneLabelState = (droneId: string) => { suffix: string; dim: boolean } | null;

const LABEL_DIM = Cesium.Color.fromCssColorString('#fdb022');

function syncEntities(
  viewer: Cesium.Viewer,
  state: TelemetryState,
  flownHome: { current: boolean },
  ground: Map<string, number>,
  labelState?: DroneLabelState,
): void {
  const byId = new Map<string, DeviceInfo>(state.devices.map((d) => [d.id, d]));

  for (const device of state.devices) {
    const dd = state.data[device.id];

    if (device.type === 'dock') {
      const rawLoc = dd?.dock?.dock_location;
      const point = validLatLon(rawLoc);
      if (!rawLoc || !point) continue; // keep the last drawn position
      const loc = { ...point, altitude: finiteOr(rawLoc.altitude, 0) };
      const entity = viewer.entities.getOrCreateEntity(device.id);
      // Docks stand on the ground; their reported altitude is shown in the height label.
      const dockGround = groundHeight(viewer, ground, device.id, loc.longitude, loc.latitude);
      entity.position = new Cesium.ConstantPositionProperty(
        Cesium.Cartesian3.fromDegrees(loc.longitude, loc.latitude, dockGround),
      );
      syncHeightReference(viewer, device.id, loc.longitude, loc.latitude, dockGround, dockGround, `${formatHeight(loc.altitude)} ASL`);
      const online = Date.now() - (dd?.heartbeat?.device_heartbeat_timestamp ?? 0) < STALE_AFTER_MS;
      const dockSelected = byId.get(device.droneId ?? '')?.id === state.selectedDeviceId;
      if (!entity.billboard) {
        entity.billboard = new Cesium.BillboardGraphics({
          width: 44,
          height: 44,
          verticalOrigin: Cesium.VerticalOrigin.CENTER,
          scaleByDistance: DOCK_SCALE_BY_DISTANCE,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        });
        entity.label = new Cesium.LabelGraphics({
          text: device.name,
          font: '13px Inter, sans-serif',
          fillColor: Cesium.Color.WHITE,
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 2,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          verticalOrigin: Cesium.VerticalOrigin.TOP,
          pixelOffset: new Cesium.Cartesian2(0, 24),
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        });
      }
      entity.billboard!.image = new Cesium.ConstantProperty(dockIcon(online, dockSelected));
      if (!flownHome.current) {
        flownHome.current = true;
        viewer.camera.flyTo({
          destination: Cesium.Cartesian3.fromDegrees(loc.longitude, loc.latitude, dockGround + HOME_FLY_HEIGHT_M),
          duration: 1.5,
        });
      }
      continue;
    }

    const rawPos = dd?.global_position?.position;
    const point = validLatLon(rawPos);
    // A payload without a usable position leaves the drone where it was last drawn.
    if (!rawPos || !point) continue;
    const status = dd?.flight_status?.flight_status ?? '';
    const livePos = { ...point, height: finiteOr(rawPos.height, 0), elevation: finiteOr(rawPos.elevation, 0) };
    const pos = defect('D3') ? stickyPosition(device.id, status, livePos) : livePos;
    const selected = state.selectedDeviceId === device.id;
    const heading = finiteOr(dd?.attitude?.yaw, 0);
    // Heights are drawn relative to the ground at the take-off point: take-off ASL maps to that ground.
    const home = validLatLon(dd?.global_position?.home_position);
    const homeGround = home ? groundHeight(viewer, ground, `home:${device.id}`, home.longitude, home.latitude) : 0;
    const offset = homeGround - (pos.elevation - pos.height);
    const droneH = pos.elevation + offset;
    const groundBelow = groundHeight(viewer, ground, `below:${device.id}`, pos.longitude, pos.latitude);
    const entity = viewer.entities.getOrCreateEntity(device.id);
    entity.position = new Cesium.ConstantPositionProperty(Cesium.Cartesian3.fromDegrees(pos.longitude, pos.latitude, droneH));
    entity.orientation = new Cesium.ConstantProperty(droneOrientation(pos.longitude, pos.latitude, droneH, heading));
    syncHeightReference(viewer, device.id, pos.longitude, pos.latitude, droneH, groundBelow, formatHeight(pos.height));
    if (!entity.model) {
      entity.model = new Cesium.ModelGraphics({
        scale: DRONE_MODEL_STYLE.scale,
        minimumPixelSize: DRONE_MODEL_STYLE.minimumPixelSize,
        maximumScale: DRONE_MODEL_STYLE.maximumScale,
        heightReference: Cesium.HeightReference.NONE,
      });
      entity.label = new Cesium.LabelGraphics({
        font: '13px Inter, sans-serif',
        fillColor: Cesium.Color.WHITE,
        outlineColor: Cesium.Color.BLACK,
        outlineWidth: 2,
        style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        verticalOrigin: Cesium.VerticalOrigin.TOP,
        pixelOffset: new Cesium.Cartesian2(0, 28),
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      });
    }
    entity.model!.uri = new Cesium.ConstantProperty(selected ? DRONE_MODEL.selected : DRONE_MODEL.unselected);
    const extra = labelState?.(device.id);
    entity.label!.text = new Cesium.ConstantProperty(`${device.name} ${status}${extra?.suffix ?? ''}`.trim());
    if (labelState) entity.label!.fillColor = new Cesium.ConstantProperty(extra?.dim ? LABEL_DIM : Cesium.Color.WHITE);

    const track = state.track[device.id];
    if (track && track.length >= 2) {
      const line = viewer.entities.getOrCreateEntity(trackId(device.id));
      const positions = Cesium.Cartesian3.fromDegreesArrayHeights(track.flatMap(([lon, lat, asl]) => [lon, lat, asl + offset]));
      if (!line.polyline) {
        line.polyline = new Cesium.PolylineGraphics({ width: 2, material: COLOR_TRACK });
      }
      line.polyline.positions = new Cesium.ConstantProperty(positions);
    }
  }

  for (const entity of viewer.entities.values.slice()) {
    if (!byId.has(ownerId(String(entity.id)))) viewer.entities.remove(entity);
  }

  viewer.scene.requestRender();
}

/** Orbit the camera around the point at the centre of the screen to a top-down (2D) or oblique (3D) pitch. */
function setView(viewer: Cesium.Viewer, view: MapView): void {
  const { scene, camera } = viewer;
  const canvas = scene.canvas;
  const centre = new Cesium.Cartesian2(canvas.clientWidth / 2, canvas.clientHeight / 2);
  const target =
    scene.globe.pick(camera.getPickRay(centre)!, scene) ?? camera.pickEllipsoid(centre, scene.globe.ellipsoid);
  scene.screenSpaceCameraController.enableTilt = view === '3d';
  if (!target) return;
  const range = Math.max(Cesium.Cartesian3.distance(camera.positionWC, target), 200);
  camera.flyToBoundingSphere(new Cesium.BoundingSphere(target, 0), {
    offset: new Cesium.HeadingPitchRange(camera.heading, view === '2d' ? PITCH_2D : PITCH_3D, range),
    duration: 0.8,
  });
}

export interface MapDebugDrone {
  id: string;
  longitude: number;
  latitude: number;
  label: string;
}

declare global {
  interface Window {
    /** Read-only view of what the incident map has drawn, for user-level tests. */
    __incidentMap?: { drones(): MapDebugDrone[]; markers(): MapDebugMarker[] };
  }
}

export interface MapDebugMarker {
  id: string;
  latitude: number;
  longitude: number;
  label: string;
}

function drawnMarkers(layer: Cesium.CustomDataSource): MapDebugMarker[] {
  const time = Cesium.JulianDate.now();
  return layer.entities.values.flatMap((e) => {
    const p = e.position?.getValue(time);
    if (!p) return [];
    const c = Cesium.Cartographic.fromCartesian(p);
    return [{ id: String(e.id), latitude: Cesium.Math.toDegrees(c.latitude), longitude: Cesium.Math.toDegrees(c.longitude), label: String(e.label?.text?.getValue(time) ?? '') }];
  });
}

/** Reads drone positions back from the drawn entities (not from the store), so a test sees what the user sees. */
function drawnDrones(viewer: Cesium.Viewer): MapDebugDrone[] {
  const { devices } = useTelemetryStore.getState();
  const out: MapDebugDrone[] = [];
  const time = Cesium.JulianDate.now();
  for (const d of devices) {
    if (d.type !== 'drone') continue;
    const e = viewer.entities.getById(d.id);
    const p = e?.position?.getValue(time);
    if (!p) continue;
    const c = Cesium.Cartographic.fromCartesian(p);
    out.push({
      id: d.id,
      longitude: Cesium.Math.toDegrees(c.longitude),
      latitude: Cesium.Math.toDegrees(c.latitude),
      label: String(e?.label?.text?.getValue(time) ?? ''),
    });
  }
  return out;
}

/** A marker drawn in its own data source, so `syncEntities` (which owns `viewer.entities`) never removes it. */
export interface OverlayMarker {
  id: string;
  latitude: number;
  longitude: number;
  label: string;
  /** mine / others / pending (not yet stored) / failed */
  tone: 'mine' | 'others' | 'pending' | 'failed';
}

const MARKER_COLOR: Record<OverlayMarker['tone'], Cesium.Color> = {
  mine: Cesium.Color.fromCssColorString('#6d8ad3'),
  others: Cesium.Color.fromCssColorString('#f16722'),
  pending: Cesium.Color.fromCssColorString('#ffffff').withAlpha(0.5),
  failed: Cesium.Color.fromCssColorString('#f8473a'),
};

function syncOverlay(viewer: Cesium.Viewer, layer: Cesium.CustomDataSource, markers: OverlayMarker[]): void {
  const keep = new Set(markers.map((m) => m.id));
  for (const e of layer.entities.values.slice()) if (!keep.has(String(e.id))) layer.entities.remove(e);
  for (const m of markers) {
    const e = layer.entities.getOrCreateEntity(m.id);
    e.position = new Cesium.ConstantPositionProperty(Cesium.Cartesian3.fromDegrees(m.longitude, m.latitude, 0));
    e.point = new Cesium.PointGraphics({
      pixelSize: 14,
      color: MARKER_COLOR[m.tone],
      outlineColor: Cesium.Color.WHITE,
      outlineWidth: 2,
      heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
    });
    e.label = new Cesium.LabelGraphics({
      text: m.label,
      font: '12px Inter, sans-serif',
      fillColor: Cesium.Color.WHITE,
      showBackground: true,
      backgroundColor: MARKER_COLOR[m.tone].withAlpha(0.85),
      backgroundPadding: new Cesium.Cartesian2(6, 3),
      verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
      pixelOffset: new Cesium.Cartesian2(0, -12),
      heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
    });
  }
  viewer.scene.requestRender();
}

type DrawnPosition = { latitude: number; longitude: number; height: number; elevation: number };
const stickyPositions = new Map<string, { status: string; pos: DrawnPosition }>();
/**
 * Injected defect D3: the drawn position is only refreshed when the drone's status changes,
 * so a drone that keeps flying stays where it was when its status last changed.
 */
export function stickyPosition(id: string, status: string, pos: DrawnPosition): DrawnPosition {
  const prev = stickyPositions.get(id);
  if (prev && prev.status === status) return prev.pos;
  stickyPositions.set(id, { status, pos });
  return pos;
}

export interface CesiumMapProps {
  /** Decorates drone labels (e.g. with freshness) and re-syncs every second so labels age without new data. */
  droneLabelState?: DroneLabelState;
  /** Exposes `window.__incidentMap` (read-only). */
  exposeDebug?: boolean;
  testId?: string;
  /** Incident markers to draw. */
  overlayMarkers?: OverlayMarker[];
  /** When set, a map click picks a location (instead of selecting a drone). */
  onPick?: (p: { latitude: number; longitude: number }) => void;
  /** Fly to this point whenever `seq` changes. */
  focus?: { latitude: number; longitude: number; seq: number } | null;
}

export function CesiumMap({ droneLabelState, exposeDebug = false, testId, overlayMarkers, onPick, focus }: CesiumMapProps = {}) {
  const overlayRef = useRef<Cesium.CustomDataSource | null>(null);
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;
  const markersRef = useRef(overlayMarkers);
  markersRef.current = overlayMarkers;
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<Cesium.Viewer | null>(null);
  const [view, setViewState] = useState<MapView>('3d');
  const labelRef = useRef(droneLabelState);
  labelRef.current = droneLabelState;
  const decorate = !!droneLabelState;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const viewer = new Cesium.Viewer(container, viewerOptions());
    viewerRef.current = viewer;
    tuneScene(viewer);
    void applyTerrain(viewer, config.mapTerrain);
    const ground = new Map<string, number>();
    const flownHome = { current: false };
    const lastPanSeq = { current: 0 };

    const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
    const overlay = new Cesium.CustomDataSource('incident-markers');
    void viewer.dataSources.add(overlay);
    overlayRef.current = overlay;
    if (markersRef.current) syncOverlay(viewer, overlay, markersRef.current);

    handler.setInputAction((movement: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
      const pickCb = onPickRef.current;
      if (pickCb) {
        // Ground under the cursor (terrain-aware), falling back to the ellipsoid on flat terrain.
        const ray = viewer.camera.getPickRay(movement.position);
        const cart =
          (ray && viewer.scene.globe.pick(ray, viewer.scene)) ?? viewer.camera.pickEllipsoid(movement.position, viewer.scene.globe.ellipsoid);
        if (!cart) return;
        const c = Cesium.Cartographic.fromCartesian(cart);
        pickCb({ latitude: Cesium.Math.toDegrees(c.latitude), longitude: Cesium.Math.toDegrees(c.longitude) });
        return;
      }
      const picked = viewer.scene.pick(movement.position);
      const entityId = picked?.id instanceof Cesium.Entity ? String(picked.id.id) : null;
      if (!entityId) return;
      const deviceId = ownerId(entityId);
      if (entityId.startsWith('track:')) return;
      const { devices, select } = useTelemetryStore.getState();
      if (devices.some((d) => d.id === deviceId && d.type === 'drone')) select(deviceId);
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

    const labels: DroneLabelState | undefined = decorate ? (id) => labelRef.current?.(id) ?? null : undefined;
    syncEntities(viewer, useTelemetryStore.getState(), flownHome, ground, labels);
    const unsubscribe = useTelemetryStore.subscribe((state) => {
      syncEntities(viewer, state, flownHome, ground, labels);
      panToDevice(viewer, state, lastPanSeq, ground);
    });
    const ageTimer = decorate ? setInterval(() => syncEntities(viewer, useTelemetryStore.getState(), flownHome, ground, labels), 1000) : null;
    if (exposeDebug) {
      window.__incidentMap = {
        drones: () => (viewer.isDestroyed() ? [] : drawnDrones(viewer)),
        markers: () => (viewer.isDestroyed() ? [] : drawnMarkers(overlay)),
      };
    }

    return () => {
      unsubscribe();
      if (ageTimer) clearInterval(ageTimer);
      if (exposeDebug) delete window.__incidentMap;
      handler.destroy();
      overlayRef.current = null;
      viewerRef.current = null;
      viewer.destroy();
    };
  }, [decorate, exposeDebug]);

  useEffect(() => {
    const viewer = viewerRef.current;
    const overlay = overlayRef.current;
    if (viewer && overlay && overlayMarkers) syncOverlay(viewer, overlay, overlayMarkers);
  }, [overlayMarkers]);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || !focus) return;
    const height = Math.max(viewer.camera.positionCartographic.height, PAN_MIN_HEIGHT_M);
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(focus.longitude, focus.latitude, Math.min(height, 2000)),
      orientation: { heading: 0, pitch: -Cesium.Math.PI_OVER_TWO, roll: 0 },
      duration: 0.8,
    });
  }, [focus]);

  useEffect(() => {
    const canvas = viewerRef.current?.scene.canvas;
    if (canvas) canvas.style.cursor = onPick ? 'crosshair' : '';
  }, [onPick]);

  const choose = (next: MapView) => {
    const viewer = viewerRef.current;
    if (!viewer || next === view) return;
    setViewState(next);
    setView(viewer, next);
  };

  return (
    <>
      <div ref={containerRef} className="map-container" data-testid={testId ?? TESTIDS.mapCanvas} />
      <div className="map-view-toggle" role="group" aria-label="Map view" data-testid={TESTIDS.mapViewToggle}>
        {(['2d', '3d'] as const).map((v) => (
          <button
            key={v}
            type="button"
            className={v === view ? 'active' : undefined}
            aria-pressed={v === view}
            data-testid={v === '2d' ? TESTIDS.mapView2d : TESTIDS.mapView3d}
            onClick={() => choose(v)}
          >
            {v.toUpperCase()}
          </button>
        ))}
      </div>
    </>
  );
}
