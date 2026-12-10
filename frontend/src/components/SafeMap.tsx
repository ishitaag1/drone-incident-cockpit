import { Component, Suspense, lazy, useMemo, useState, type ComponentType, type ReactNode } from 'react';
import type { CesiumMapProps } from './CesiumMap';

/**
 * The map, loaded on demand and fenced off from the rest of the page.
 *
 * The map's code is a separate download. If that download fails (a network blip while the page
 * loads) or the map throws while rendering, React would otherwise unmount the whole page, and
 * a responder would lose the incident, chat and drone list along with the map. Here the failure
 * is contained to the map area, which says so and offers to try again.
 */
type Loader = () => Promise<{ default: ComponentType<CesiumMapProps> }>;

const loadCesiumMap: Loader = () => import('./CesiumMap').then((m) => ({ default: m.CesiumMap }));

interface BoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}

class MapBoundary extends Component<BoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(error: Error): void {
    console.warn('[map] could not be loaded or crashed; the rest of the page keeps working', error);
  }

  render(): ReactNode {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export const MAP_ERROR_TESTIDS = { error: 'map-load-error', retry: 'map-load-retry' } as const;

export function SafeMap({ loader = loadCesiumMap, ...props }: CesiumMapProps & { loader?: Loader }) {
  const [attempt, setAttempt] = useState(0);
  // A new lazy component per attempt: React caches a rejected lazy import, so retrying needs a fresh one.
  const Map = useMemo(() => lazy(loader), [attempt, loader]);

  return (
    <MapBoundary
      key={attempt}
      fallback={
        <div className="map-loading map-error" role="alert" data-testid={MAP_ERROR_TESTIDS.error}>
          <div>
            <p>The map could not be loaded. Everything else on this page still works.</p>
            <button className="btn btn-small" data-testid={MAP_ERROR_TESTIDS.retry} onClick={() => setAttempt((n) => n + 1)}>
              Try again
            </button>
          </div>
        </div>
      }
    >
      <Suspense fallback={<div className="map-loading">Loading map…</div>}>
        <Map {...props} />
      </Suspense>
    </MapBoundary>
  );
}
