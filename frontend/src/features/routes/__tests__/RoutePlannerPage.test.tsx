import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';

import RoutePlannerPage from '@/features/routes/RoutePlannerPage';

const { previewResponse, suggestions, api } = vi.hoisted(() => ({
  api: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
  previewResponse: {
    polyline: [],
    distanceM: 0,
    elevationGainM: 0,
    estimatedTimeSec: 0,
    estimatedTss: 0,
    provider: 'MANUAL',
    profile: 'manual',
    pavedDistanceM: 0,
    unpavedDistanceM: 0,
    cyclewayDistanceM: 0,
    quietDistanceM: 0,
    notices: [],
  },
  suggestions: [
    {
      waypoints: [
        [50.06, 19.94],
        [50.08, 19.99],
        [50.06, 19.94],
      ],
      preview: {
        polyline: [
          [50.06, 19.94],
          [50.07, 19.97],
          [50.08, 19.99],
          [50.06, 19.94],
        ],
        distanceM: 38000,
        elevationGainM: 420,
        estimatedTimeSec: 5100,
        estimatedTss: 98,
        provider: 'BRouter',
        profile: 'safety#1',
        pavedDistanceM: 25000,
        unpavedDistanceM: 3000,
        cyclewayDistanceM: 9000,
        quietDistanceM: 21000,
        notices: [],
      },
      sourceName: 'Weekend Loop',
      sourceType: 'planned-route',
      strategy: 'Wariant dłuższej pętli na bazie historii',
      style: 'balanced',
      seed: 123,
    },
    {
      waypoints: [
        [50.06, 19.94],
        [50.09, 20.01],
        [50.06, 19.94],
      ],
      preview: {
        polyline: [
          [50.06, 19.94],
          [50.075, 19.98],
          [50.09, 20.01],
          [50.06, 19.94],
        ],
        distanceM: 45000,
        elevationGainM: 650,
        estimatedTimeSec: 5600,
        estimatedTss: 118,
        provider: 'BRouter',
        profile: 'hillclimb#0',
        pavedDistanceM: 21000,
        unpavedDistanceM: 5000,
        cyclewayDistanceM: 6000,
        quietDistanceM: 17000,
        notices: [],
      },
      sourceName: 'Climb Builder',
      sourceType: 'activity',
      strategy: 'Wariant trudniejszy',
      style: 'harder',
      seed: 124,
    },
  ],
}));

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

vi.mock('@/api/client', () => ({ default: api }));

const routeCalls = () => api.post.mock.calls.filter(([url]) => url === '/routes/preview');
const generateCalls = () => api.post.mock.calls.filter(([url]) => url === '/routes/generate/alternatives');

vi.mock('@/features/routes/map/RouteMap', () => ({
  default: ({
    onAddWaypoint,
    generatedAlternatives,
    selectedAlternativeIndex,
    onCycleAlternative,
    onSelectAlternative,
    home,
  }: {
    home?: [number, number] | null;
    onAddWaypoint: (latlng: [number, number]) => void;
    generatedAlternatives: Array<{ sourceName: string }>;
    selectedAlternativeIndex: number;
    onCycleAlternative: (direction: -1 | 1) => void;
    onSelectAlternative: (index: number) => void;
  }) => (
    <div>
      <button type="button" data-testid="route-map" onClick={() => onAddWaypoint([50.06, 19.94])}>
        MapMock {home?.join(' ')}
      </button>
      {generatedAlternatives.length > 0 && (
        <div>
          <div>{generatedAlternatives[selectedAlternativeIndex]?.sourceName}</div>
          <button aria-label="Poprzednia propozycja" onClick={() => onCycleAlternative(-1)} />
          <button aria-label="Następna propozycja" onClick={() => onCycleAlternative(1)} />
          {generatedAlternatives.map((alternative, index) => (
            <button
              key={alternative.sourceName}
              aria-label={`Pokaż propozycję ${index + 1}`}
              onClick={() => onSelectAlternative(index)}
            >
              Propozycja {index + 1}
            </button>
          ))}
        </div>
      )}
    </div>
  ),
}));

vi.mock('@/ui/ElevationProfile', () => ({
  default: () => <div data-testid="elevation-profile">ElevationMock</div>,
}));

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <RoutePlannerPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('RoutePlannerPage', () => {
  beforeEach(() => {
    api.get.mockReset().mockImplementation((url: string) => Promise.resolve({
      data: url === '/v2/activities' ? { items: [
        { id: 'indoor', indoor: true, summaryPolyline: null },
        { id: 'outdoor', indoor: false, summaryPolyline: '_p~iF~ps|U_ulLnnqC' },
      ] } : [],
    }));
    api.post.mockReset().mockImplementation((url: string) => Promise.resolve({
      data: url === '/routes/preview' ? previewResponse
        : url === '/routes/generate/alternatives' ? suggestions
        : { elevations: [] },
    }));
  });

  it('renders main layout elements', () => {
    renderPage();
    expect(screen.getByRole('heading', { name: 'Trasy' })).toBeDefined();
    expect(screen.getByTestId('route-map')).toBeDefined();
    expect(screen.getByTestId('elevation-profile')).toBeDefined();
    expect(screen.getByLabelText('Nazwa trasy')).toBeDefined();
    expect(screen.getByText('Pokaż dymki pogodowe na trasie')).toBeDefined();
  });

  it('opens the map where the last outdoor ride started', async () => {
    renderPage();
    expect(await screen.findByText('MapMock 38.5 -120.2')).toBeDefined();
  });

  it('disables save button when no name or waypoints', () => {
    renderPage();
    const saveBtn = screen.getByText('Zapisz');
    expect(saveBtn.closest('button')?.disabled).toBe(true);
  });

  it('shows empty routes message', async () => {
    renderPage();
    expect(await screen.findByText('Brak zapisanych tras')).toBeDefined();
  });

  it('enables undo after adding a waypoint via map click', async () => {
    renderPage();
    const map = screen.getByTestId('route-map');
    fireEvent.click(map);
    const undoBtn = screen.getByText('Cofnij');
    expect(undoBtn.closest('button')?.disabled).toBe(false);
  });

  it('requests route preview from backend with default preferences after adding two points', async () => {
    renderPage();
    const map = screen.getByTestId('route-map');

    fireEvent.click(map);
    fireEvent.click(map);

    await waitFor(() => {
      expect(routeCalls()[0]?.[1]).toEqual({
        waypoints: [
          [50.06, 19.94],
          [50.06, 19.94],
        ],
        preferences: {
          trafficPreference: 'quieter',
          surfacePreference: 'asphalt',
          distancePreference: 'balanced',
          climbPreference: 'balanced',
          familiarRoadsPreference: 'prefer',
          cycleRoutePreference: 'prefer',
        },
      });
    });
  });

  it('requests generated route alternatives from backend with default generator settings', async () => {
    renderPage();

    fireEvent.click(screen.getByText('Generuj 3 warianty'));

    await waitFor(() => {
      expect(generateCalls()[0]?.[1]).toEqual({
        startPoint: null,
        targetDistanceKm: 40,
        style: 'balanced',
        variationLevel: 35,
        seed: expect.any(Number),
        routePlanningPreferences: {
          trafficPreference: 'quieter',
          surfacePreference: 'asphalt',
          distancePreference: 'balanced',
          climbPreference: 'balanced',
          familiarRoadsPreference: 'prefer',
          cycleRoutePreference: 'prefer',
        },
      });
    });
  });

  it('renders generated alternatives after backend response', async () => {
    renderPage();

    fireEvent.click(screen.getByText('Generuj 3 warianty'));

    expect(await screen.findByText('Weekend Loop')).toBeDefined();
    expect(screen.getByLabelText('Poprzednia propozycja')).toBeDefined();
    expect(screen.getByLabelText('Następna propozycja')).toBeDefined();
    expect(screen.getByLabelText('Pokaż propozycję 1')).toBeDefined();
    expect(screen.getByLabelText('Pokaż propozycję 2')).toBeDefined();

    fireEvent.click(screen.getByLabelText('Następna propozycja'));

    expect(await screen.findByText('Climb Builder')).toBeDefined();
  });
});
