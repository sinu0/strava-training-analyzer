import { useEffect, type ReactNode } from 'react';
import { MapContainer, TileLayer, useMap, type MapContainerProps } from 'react-leaflet';

import { MAP_TILE_CONFIG } from '@/constants/mapTiles';

import LeafletTeardownGuard from './LeafletTeardownGuard';

import type { LatLngBoundsExpression } from 'leaflet';

import 'leaflet/dist/leaflet.css';

export interface LeafletMapFit {
  /** Memoise it: the map refits whenever the identity changes. */
  bounds: LatLngBoundsExpression;
  padding?: number;
  maxZoom?: number;
}

export interface LeafletMapProps extends Omit<MapContainerProps, 'children' | 'style'> {
  /** Base tiles; defaults to the cycling style. */
  tile?: keyof typeof MAP_TILE_CONFIG;
  /** Fit the view to bounds, again after the container resizes. */
  fit?: LeafletMapFit | null;
  /** Layers on top of the base tiles (polylines, markers, overlays, handlers). */
  children?: ReactNode;
}

function FitBounds({ bounds, padding = 25, maxZoom }: LeafletMapFit) {
  const map = useMap();
  useEffect(() => {
    let resizeFrame: number | null = null;
    const sync = () => {
      map.invalidateSize(false);
      map.fitBounds(bounds, { padding: [padding, padding], maxZoom });
    };
    const schedule = () => {
      if (resizeFrame != null) window.cancelAnimationFrame(resizeFrame);
      resizeFrame = window.requestAnimationFrame(sync);
    };
    const frame = window.requestAnimationFrame(sync);
    const timeout = window.setTimeout(sync, 180);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
    observer?.observe(map.getContainer());
    window.addEventListener('resize', schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      if (resizeFrame != null) window.cancelAnimationFrame(resizeFrame);
      window.clearTimeout(timeout);
      observer?.disconnect();
      window.removeEventListener('resize', schedule);
    };
  }, [map, bounds, padding, maxZoom]);
  return null;
}

/** The base every Leaflet map shares: container filling its parent, themed base tiles with attribution, fit-to-bounds and the zoom-teardown guard. Not in the `@/ui` index (it would pull leaflet into the initial chunk) — import `@/ui/LeafletMap`. */
export default function LeafletMap({ tile = 'cycling', fit, children, ...rest }: LeafletMapProps) {
  return (
    <MapContainer {...rest} style={{ height: '100%', width: '100%' }}>
      <TileLayer url={MAP_TILE_CONFIG[tile].url} attribution={MAP_TILE_CONFIG[tile].attribution} />
      {children}
      {fit ? <FitBounds {...fit} /> : null}
      <LeafletTeardownGuard />
    </MapContainer>
  );
}
