import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { CYCLE_PATHS_OVERLAY, CYCLE_ROUTES_OVERLAY, MAP_TILE_CONFIG } from '@/constants/mapTiles';

import RouteDrawingMap from '../RouteDrawingMap';

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  TileLayer: ({ url }: { url: string }) => <div data-testid="tile-layer" data-url={url} />,
  CircleMarker: () => null,
  Marker: () => null,
  Polyline: () => null,
  Popup: () => null,
  useMap: () => ({ getContainer: () => document.createElement('div') }),
  useMapEvents: () => null,
}));

function tileUrls(showCycleRoutes?: boolean) {
  render(
    <RouteDrawingMap
      waypoints={[]}
      polyline={[]}
      mapVariant="cycling"
      showCycleRoutes={showCycleRoutes}
      onAddWaypoint={vi.fn()}
      onMoveWaypoint={vi.fn()}
      onRemoveWaypoint={vi.fn()}
    />,
  );
  return screen.getAllByTestId('tile-layer').map((layer) => layer.getAttribute('data-url'));
}

describe('RouteDrawingMap cycle-route overlay', () => {
  it('draws the cycle-route overlay above the base layer when enabled', () => {
    expect(tileUrls(true)).toEqual([MAP_TILE_CONFIG.cycling.url, CYCLE_PATHS_OVERLAY.url, CYCLE_ROUTES_OVERLAY.url]);
  });

  it('draws only the base layer when disabled', () => {
    expect(tileUrls(false)).toEqual([MAP_TILE_CONFIG.cycling.url]);
  });
});
