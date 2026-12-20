import { ThemeProvider } from '@mui/material/styles';
import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

import RouteHeatmap from '../features/history/map/RouteHeatmap';
import theme from '../theme/theme';

import type { ActivityHeatmapData } from '../types/activity';

vi.mock('leaflet', () => ({}));

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children?: React.ReactNode }) => <div data-testid="heatmap-map">{children}</div>,
  TileLayer: ({ url }: { url: string }) => <div data-testid="heatmap-tile" data-url={url} />,
  useMap: () => ({
    fitBounds: vi.fn(),
    invalidateSize: vi.fn(),
    getContainer: () => document.createElement('div'),
  }),
}));

const useRouteHeatmapMock = vi.fn();
vi.mock('../hooks/useActivities', () => ({
  useRouteHeatmap: () => useRouteHeatmapMock(),
}));

function renderWithTheme(ui: React.ReactElement) {
  return render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);
}

const mockData: ActivityHeatmapData = {
  routeCount: 7,
  segmentCount: 4,
  segments: [],
  bounds: { north: 50.1, south: 49.9, east: 20.0, west: 19.8 },
  totalDistanceKm: 312.7,
  maxCount: 10,
  status: 'ready',
  uniqueKm: 187.4,
  version: 42,
  pendingCount: 0,
};

describe('RouteHeatmap', () => {
  beforeEach(() => {
    useRouteHeatmapMock.mockReset();
  });

  it('renders loading skeleton while fetching data', () => {
    useRouteHeatmapMock.mockReturnValue({ data: undefined, isLoading: true, isError: false });
    renderWithTheme(<RouteHeatmap />);
    expect(screen.getByTestId('heatmap-loading')).toBeDefined();
  });

  it('renders empty state when there are no routes', () => {
    useRouteHeatmapMock.mockReturnValue({
      data: { ...mockData, segmentCount: 0, routeCount: 0, bounds: null, totalDistanceKm: 0, maxCount: 0, uniqueKm: 0 },
      isLoading: false,
      isError: false,
    });
    renderWithTheme(<RouteHeatmap />);
    expect(screen.getByTestId('heatmap-empty')).toBeDefined();
    expect(screen.getByText(/Brak tras/i)).toBeDefined();
  });

  it('renders map container when segments are provided', () => {
    useRouteHeatmapMock.mockReturnValue({
      data: mockData,
      isLoading: false,
      isError: false,
    });
    renderWithTheme(<RouteHeatmap />);
    expect(screen.getByTestId('route-heatmap').style.height).toBe('72vh');
    expect(screen.getByTestId('heatmap-map')).toBeDefined();
    const tiles = screen.getAllByTestId('heatmap-tile');
    expect(tiles[0]?.getAttribute('data-url')).toContain('openstreetmap.org');
    expect(tiles[1]?.getAttribute('data-url')).toContain('/api/activities/heatmap/tile');
  });

  it('renders the tile heatmap from a lightweight summary without segment geometry', () => {
    useRouteHeatmapMock.mockReturnValue({
      data: { ...mockData, segments: [], segmentCount: 20_739 },
      isLoading: false,
      isError: false,
    });

    renderWithTheme(<RouteHeatmap />);

    expect(screen.getByTestId('route-heatmap')).toBeDefined();
    expect(screen.getAllByTestId('heatmap-tile')[1]?.getAttribute('data-url')).toContain('/api/activities/heatmap/tile');
  });

  it('renders stats overlay with activity count and total distance', () => {
    useRouteHeatmapMock.mockReturnValue({
      data: mockData,
      isLoading: false,
      isError: false,
    });
    renderWithTheme(<RouteHeatmap />);
    expect(screen.getByTestId('heatmap-stats')).toBeDefined();
    expect(screen.getByText('7')).toBeDefined();
    expect(screen.getByText(/313|312/)).toBeDefined();
    // maxCount from data (10) should be shown
    expect(screen.getByText(/10×/)).toBeDefined();
  });

  it('versions the heatmap tile URL so a new aggregate bypasses cached tiles', () => {
    useRouteHeatmapMock.mockReturnValue({ data: mockData, isLoading: false, isError: false });
    renderWithTheme(<RouteHeatmap />);
    expect(screen.getAllByTestId('heatmap-tile')[1]?.getAttribute('data-url'))
      .toBe('/api/activities/heatmap/tile/{z}/{x}/{y}.png?v=42');
  });

  it('shows unique km from the backend', () => {
    useRouteHeatmapMock.mockReturnValue({ data: mockData, isLoading: false, isError: false });
    renderWithTheme(<RouteHeatmap />);
    expect(screen.getByText('~187 km')).toBeDefined();
  });

  it('keeps the map usable and shows a progress note while rides are pending', () => {
    useRouteHeatmapMock.mockReturnValue({
      data: { ...mockData, status: 'rebuilding', pendingCount: 5 },
      isLoading: false,
      isError: false,
    });
    renderWithTheme(<RouteHeatmap />);
    expect(screen.getByTestId('heatmap-map')).toBeDefined();
    expect(screen.getByTestId('heatmap-pending').textContent).toContain('Przetwarzam 5 jazd');
  });

  it('shows the map instead of the empty state while the first build is pending', () => {
    useRouteHeatmapMock.mockReturnValue({
      data: { ...mockData, segmentCount: 0, bounds: null, pendingCount: 12 },
      isLoading: false,
      isError: false,
    });
    renderWithTheme(<RouteHeatmap />);
    expect(screen.queryByTestId('heatmap-empty')).toBeNull();
    expect(screen.getByTestId('heatmap-pending')).toBeDefined();
  });

  it('hides the progress note when nothing is pending', () => {
    useRouteHeatmapMock.mockReturnValue({ data: mockData, isLoading: false, isError: false });
    renderWithTheme(<RouteHeatmap />);
    expect(screen.queryByTestId('heatmap-pending')).toBeNull();
  });
});
