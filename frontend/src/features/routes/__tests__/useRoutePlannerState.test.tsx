import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useRoutePlannerState } from '@/features/routes/useRoutePlannerState';
import type { GeneratedRouteSuggestion, PlannedRoute, RoutePreview } from '@/types/route';

import type { ReactNode } from 'react';

type Point = [number, number];

// Controllable apiClient: each POST returns a promise the test can resolve in any order.
const { api } = vi.hoisted(() => ({ api: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }));
vi.mock('@/api/client', () => ({ default: api }));

interface PendingCall {
  url: string;
  body: Record<string, unknown>;
  signal?: AbortSignal;
  resolve: (data: unknown) => void;
  reject: (error: unknown) => void;
}

let pending: PendingCall[] = [];
let autoResolve = true;

const DEFAULT_PREFERENCES = {
  trafficPreference: 'quieter',
  surfacePreference: 'asphalt',
  distancePreference: 'balanced',
  climbPreference: 'balanced',
  familiarRoadsPreference: 'prefer',
  cycleRoutePreference: 'prefer',
};

/** Routed line: the waypoints with a midpoint between each pair, so it differs from the straight line. */
function routedLine(waypoints: Point[]): Point[] {
  return waypoints.flatMap((point, index) => {
    const next = waypoints[index + 1];
    return next ? [point, [(point[0] + next[0]) / 2, (point[1] + next[1]) / 2 + 0.001] as Point] : [point];
  });
}

function previewFor(waypoints: Point[], overrides: Partial<RoutePreview> = {}): RoutePreview {
  return {
    polyline: routedLine(waypoints),
    distanceM: waypoints.length * 1000,
    elevationGainM: 120,
    estimatedTimeSec: 600,
    estimatedTss: 12,
    provider: 'valhalla',
    profile: 'road',
    pavedDistanceM: 1000,
    unpavedDistanceM: 0,
    cyclewayDistanceM: 0,
    quietDistanceM: 500,
    notices: [],
    ...overrides,
  };
}

function defaultResponse(url: string, body: Record<string, unknown>): unknown {
  if (url === '/routes/preview') return previewFor(body.waypoints as Point[]);
  if (url === '/v2/elevation') return { elevations: (body.points as Point[]).map((_, index) => 200 + index) };
  if (url === '/routes/generate/alternatives') return [];
  if (url === '/routes') return { id: 'new', ...body };
  throw new Error(`unexpected POST ${url}`);
}

function calls(url: string) {
  return api.post.mock.calls.filter(([calledUrl]) => calledUrl === url);
}

function pendingFor(url: string) {
  return pending.filter((call) => call.url === url);
}

const suggestion = (name: string, waypoints: Point[]): GeneratedRouteSuggestion => ({
  waypoints,
  preview: previewFor(waypoints, { provider: 'valhalla', distanceM: 40_000 }),
  sourceName: name,
  sourceType: 'activity',
  strategy: `Strategy ${name}`,
  style: 'balanced',
  seed: 1,
});

const savedRoute: PlannedRoute = {
  id: 'route-1',
  name: 'Saved loop',
  description: 'desc',
  waypoints: [
    { index: 0, lat: 50.1, lng: 19.9 },
    { index: 1, lat: 50.2, lng: 19.8 },
  ],
  polyline: [[50.1, 19.9], [50.15, 19.85], [50.2, 19.8]],
  totalDistanceM: 25_000,
  totalElevationGainM: 310,
  totalElevationLossM: 310,
  estimatedTimeSec: 3600,
  estimatedTss: 50,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
} as PlannedRoute;

function renderPlanner() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(() => useRoutePlannerState(), { wrapper });
}

const A: Point = [50.06, 19.94];
const B: Point = [50.07, 19.95];
const C: Point = [50.08, 19.97];
const D: Point = [50.09, 19.99];

describe('useRoutePlannerState', () => {
  beforeEach(() => {
    pending = [];
    autoResolve = true;
    api.get.mockReset().mockResolvedValue({ data: [] });
    api.delete.mockReset().mockResolvedValue({});
    api.post.mockReset().mockImplementation((url: string, body: Record<string, unknown>, config?: { signal?: AbortSignal }) => {
      if (autoResolve) return Promise.resolve({ data: defaultResponse(url, body) });
      return new Promise((resolve, reject) => {
        pending.push({ url, body, signal: config?.signal, resolve: (data) => resolve({ data }), reject });
      });
    });
  });

  it('calculates the route with default preferences after adding two waypoints, then loads the elevation', async () => {
    const { result } = renderPlanner();

    expect(result.current.generatorDistanceKm).toBe(40);
    expect(result.current.generatorVariationLevel).toBe(35);
    expect(result.current.showWeather).toBe(false);

    act(() => result.current.handleAddWaypoint(A));
    act(() => result.current.handleAddWaypoint(B));
    expect(result.current.waypoints).toEqual([A, B]);

    await waitFor(() => expect(result.current.polyline).toEqual(routedLine([A, B])));
    expect(calls('/routes/preview')).toHaveLength(1);
    expect(calls('/routes/preview')[0]![1]).toEqual({ waypoints: [A, B], preferences: DEFAULT_PREFERENCES });
    expect(result.current.totalDistance).toBe(2000);
    expect(result.current.totalGain).toBe(120);
    expect(result.current.estimatedTimeSec).toBe(600);
    expect(result.current.routeProviderLabel).toBe('VALHALLA');

    await waitFor(() => expect(result.current.elevationPoints).toHaveLength(3));
    expect(calls('/v2/elevation')[0]![1]).toEqual({ points: routedLine([A, B]) });
    expect(result.current.isRouting).toBe(false);
  });

  it('debounces quick waypoint drags into one route request for the final position', async () => {
    const { result } = renderPlanner();

    act(() => result.current.handleAddWaypoint(A));
    act(() => result.current.handleAddWaypoint(B));
    act(() => result.current.handleMoveWaypoint(1, C));
    act(() => result.current.handleMoveWaypoint(1, D));

    await waitFor(() => expect(result.current.polyline).toEqual(routedLine([A, D])));
    expect(calls('/routes/preview').map(([, body]) => body.waypoints)).toEqual([[A, D]]);
  });

  it('recalculates immediately when a waypoint is removed or undone', async () => {
    const { result } = renderPlanner();
    act(() => result.current.handleAddWaypoint(A));
    act(() => result.current.handleAddWaypoint(B));
    act(() => result.current.handleAddWaypoint(C));
    await waitFor(() => expect(result.current.polyline).toEqual(routedLine([A, B, C])));

    act(() => result.current.handleRemoveWaypoint(1));
    expect(result.current.waypoints).toEqual([A, C]);
    await waitFor(() => expect(result.current.polyline).toEqual(routedLine([A, C])));

    act(() => result.current.handleUndo());
    expect(result.current.waypoints).toEqual([A]);
    await waitFor(() => expect(result.current.polyline).toEqual([A]));
    expect(result.current.totalDistance).toBe(0);
    expect(result.current.elevationPoints).toEqual([]);
  });

  it('computes the climb from the elevation profile when the preview has none', async () => {
    api.post.mockImplementation((url: string, body: Record<string, unknown>) =>
      Promise.resolve({
        data: url === '/routes/preview' ? previewFor(body.waypoints as Point[], { elevationGainM: 0 }) : defaultResponse(url, body),
      }));
    const { result } = renderPlanner();
    act(() => result.current.handleAddWaypoint(A));
    act(() => result.current.handleAddWaypoint(B));

    // elevations 200, 201, 202 → 2 m of climbing
    await waitFor(() => expect(result.current.totalGain).toBe(2));
  });

  it('recalculates with the new preferences', async () => {
    const { result } = renderPlanner();
    act(() => result.current.handleAddWaypoint(A));
    act(() => result.current.handleAddWaypoint(B));
    await waitFor(() => expect(calls('/routes/preview')).toHaveLength(1));

    act(() => result.current.setRoutingPreferences((current) => ({ ...current, surfacePreference: 'gravel' })));

    await waitFor(() => expect(calls('/routes/preview')).toHaveLength(2));
    expect(calls('/routes/preview')[1]![1]).toEqual({
      waypoints: [A, B],
      preferences: { ...DEFAULT_PREFERENCES, surfacePreference: 'gravel' },
    });
  });

  it('clears the route but keeps the preferences and generator settings', async () => {
    const { result } = renderPlanner();
    act(() => result.current.setGeneratorDistanceKm(60));
    act(() => result.current.handleAddWaypoint(A));
    act(() => result.current.handleAddWaypoint(B));
    await waitFor(() => expect(result.current.polyline).toEqual(routedLine([A, B])));

    act(() => result.current.handleClear());

    expect(result.current.waypoints).toEqual([]);
    expect(result.current.polyline).toEqual([]);
    expect(result.current.totalDistance).toBe(0);
    expect(result.current.routePreview).toBeNull();
    expect(result.current.generatorDistanceKm).toBe(60);
  });

  it('shows a saved route without recalculating it and loads its elevation', async () => {
    const { result } = renderPlanner();

    act(() => result.current.handleSelectRoute(savedRoute));

    expect(result.current.waypoints).toEqual([[50.1, 19.9], [50.2, 19.8]]);
    expect(result.current.polyline).toEqual(savedRoute.polyline);
    expect(result.current.routeName).toBe('Saved loop');
    expect(result.current.totalDistance).toBe(25_000);
    expect(result.current.routeProviderLabel).toBe('Zapisana trasa');
    await waitFor(() => expect(result.current.elevationPoints).toHaveLength(3));
    expect(result.current.totalGain).toBe(310);
    expect(calls('/routes/preview')).toHaveLength(0);
  });

  it('generates loops, shows the first one and switches between them', async () => {
    const first = suggestion('Weekend Loop', [A, B, A]);
    const second = suggestion('Climb Builder', [A, C, A]);
    api.post.mockImplementation((url: string, body: Record<string, unknown>) =>
      Promise.resolve({ data: url === '/routes/generate/alternatives' ? [first, second] : defaultResponse(url, body) }));
    const { result } = renderPlanner();

    act(() => {
      void result.current.handleGenerateFromHistory();
    });

    await waitFor(() => expect(result.current.generatedAlternatives).toEqual([first, second]));
    expect(calls('/routes/generate/alternatives')[0]![1]).toMatchObject({
      startPoint: null,
      targetDistanceKm: 40,
      style: 'balanced',
      variationLevel: 35,
      routePlanningPreferences: DEFAULT_PREFERENCES,
    });
    expect(result.current.waypoints).toEqual([A, B, A]);
    expect(result.current.polyline).toEqual(first.preview.polyline);
    expect(result.current.routeName).toBe('Inspiracja: Weekend Loop');
    expect(result.current.generationInfo?.sourceName).toBe('Weekend Loop');
    expect(result.current.isGenerating).toBe(false);
    await waitFor(() => expect(result.current.elevationPoints.length).toBeGreaterThan(0));

    act(() => result.current.handleCycleAlternative(1));
    expect(result.current.selectedAlternativeIndex).toBe(1);
    expect(result.current.polyline).toEqual(second.preview.polyline);
    expect(result.current.totalDistance).toBe(40_000);

    act(() => result.current.handleSelectAlternative(0));
    expect(result.current.polyline).toEqual(first.preview.polyline);

    // editing the drawn route drops the alternatives
    act(() => result.current.handleAddWaypoint(D));
    expect(result.current.generatedAlternatives).toEqual([]);
    expect(result.current.generationInfo).toBeNull();
    expect(calls('/routes/preview')).toHaveLength(0);
  });

  it('reports a generation without suggestions and a failed generation', async () => {
    const { result } = renderPlanner();

    act(() => {
      void result.current.handleGenerateFromHistory();
    });
    await waitFor(() => expect(result.current.generationError).toBe('Generator nie zwrócił żadnej propozycji.'));

    api.post.mockImplementation(() => Promise.reject(new Error('Generator down')));
    act(() => {
      void result.current.handleGenerateFromHistory();
    });
    await waitFor(() => expect(result.current.generationError).toBe('Nie udało się wygenerować trasy z historii.'));
    expect(result.current.generatedAlternatives).toEqual([]);
  });

  it('sends the target elevation only when it is filled', async () => {
    const { result } = renderPlanner();
    const generate = async () => {
      const before = calls('/routes/generate/alternatives').length;
      act(() => {
        void result.current.handleGenerateFromHistory();
      });
      await waitFor(() => expect(calls('/routes/generate/alternatives')).toHaveLength(before + 1));
      await waitFor(() => expect(result.current.isGenerating).toBe(false));
      return calls('/routes/generate/alternatives')[before]![1];
    };

    expect(await generate()).not.toHaveProperty('targetElevationM');

    act(() => result.current.setGeneratorElevationM(850));
    expect(await generate()).toMatchObject({ targetElevationM: 850, targetDistanceKm: 40 });

    act(() => result.current.setGeneratorElevationM(null));
    expect(await generate()).not.toHaveProperty('targetElevationM');
  });

  it('keeps the target elevation within 0–5000 m', () => {
    const { result } = renderPlanner();

    act(() => result.current.setGeneratorElevationM(9000));
    expect(result.current.generatorElevationM).toBe(5000);

    act(() => result.current.setGeneratorElevationM(-20));
    expect(result.current.generatorElevationM).toBe(0);
  });

  it('saves the drawn route with its line and elevations', async () => {
    const { result } = renderPlanner();
    act(() => result.current.handleAddWaypoint(A));
    act(() => result.current.handleAddWaypoint(B));
    act(() => result.current.setRouteName('Evening'));
    await waitFor(() => expect(result.current.elevationPoints).toHaveLength(3));

    act(() => result.current.handleSave());

    await waitFor(() => expect(calls('/routes')).toHaveLength(1));
    expect(calls('/routes')[0]![1]).toEqual({
      name: 'Evening',
      description: undefined,
      waypoints: [
        { index: 0, lat: A[0], lng: A[1] },
        { index: 1, lat: B[0], lng: B[1] },
      ],
      polyline: routedLine([A, B]),
      elevations: [200, 201, 202],
    });
  });
});

describe('useRoutePlannerState — a slow older response never replaces a newer one', () => {
  beforeEach(() => {
    pending = [];
    autoResolve = false;
    api.get.mockReset().mockResolvedValue({ data: [] });
    api.post.mockReset().mockImplementation((url: string, body: Record<string, unknown>, config?: { signal?: AbortSignal }) =>
      new Promise((resolve, reject) => {
        pending.push({ url, body, signal: config?.signal, resolve: (data) => resolve({ data }), reject });
      }));
  });

  const answer = async (call: PendingCall, data: unknown = defaultResponse(call.url, call.body)) => {
    await act(async () => {
      call.resolve(data);
      await Promise.resolve();
    });
  };

  it('two quick waypoint changes: the first route resolving last does not win', async () => {
    const { result } = renderPlanner();
    act(() => result.current.handleAddWaypoint(A));
    act(() => result.current.handleAddWaypoint(B));
    await waitFor(() => expect(pendingFor('/routes/preview')).toHaveLength(1));

    act(() => result.current.handleMoveWaypoint(1, C));
    await waitFor(() => expect(pendingFor('/routes/preview')).toHaveLength(2));
    const [older, newer] = pendingFor('/routes/preview');

    await answer(newer!);
    await waitFor(() => expect(result.current.polyline).toEqual(routedLine([A, C])));
    await answer(older!);

    expect(result.current.polyline).toEqual(routedLine([A, C]));
    expect(older!.signal?.aborted).toBe(true);
  });

  it('a preference change while calculating: the old-preference route resolving last does not win', async () => {
    const { result } = renderPlanner();
    act(() => result.current.handleAddWaypoint(A));
    act(() => result.current.handleAddWaypoint(B));
    await waitFor(() => expect(pendingFor('/routes/preview')).toHaveLength(1));

    act(() => result.current.setRoutingPreferences((current) => ({ ...current, surfacePreference: 'gravel' })));
    await waitFor(() => expect(pendingFor('/routes/preview')).toHaveLength(2));
    const [older, newer] = pendingFor('/routes/preview');

    await answer(newer!, previewFor([A, B], { distanceM: 7777 }));
    await waitFor(() => expect(result.current.totalDistance).toBe(7777));
    await answer(older!, previewFor([A, B], { distanceM: 1111 }));

    expect(result.current.totalDistance).toBe(7777);
  });

  it('the elevation of an older route resolving last does not replace the current profile', async () => {
    const { result } = renderPlanner();
    act(() => result.current.handleAddWaypoint(A));
    act(() => result.current.handleAddWaypoint(B));
    await waitFor(() => expect(pendingFor('/routes/preview')).toHaveLength(1));
    await answer(pendingFor('/routes/preview')[0]!);
    await waitFor(() => expect(pendingFor('/v2/elevation')).toHaveLength(1));

    act(() => result.current.handleMoveWaypoint(1, C));
    await waitFor(() => expect(pendingFor('/routes/preview')).toHaveLength(2));
    await answer(pendingFor('/routes/preview')[1]!);
    await waitFor(() => expect(pendingFor('/v2/elevation')).toHaveLength(2));
    const [olderElevation, newerElevation] = pendingFor('/v2/elevation');

    await answer(newerElevation!, { elevations: [300, 310, 320] });
    await waitFor(() => expect(result.current.elevationPoints.map((point) => point.elevation)).toEqual([300, 310, 320]));
    await answer(olderElevation!, { elevations: [200, 201, 202] });

    expect(result.current.elevationPoints.map((point) => point.elevation)).toEqual([300, 310, 320]);
  });

  it('a route calculation resolving after a saved route was opened does not replace it', async () => {
    const { result } = renderPlanner();
    act(() => result.current.handleAddWaypoint(A));
    act(() => result.current.handleAddWaypoint(B));
    await waitFor(() => expect(pendingFor('/routes/preview')).toHaveLength(1));

    act(() => result.current.handleSelectRoute(savedRoute));
    await answer(pendingFor('/routes/preview')[0]!);

    expect(result.current.polyline).toEqual(savedRoute.polyline);
    expect(result.current.totalDistance).toBe(25_000);
  });

  it('loops generated after the user edited the route do not replace the edit', async () => {
    const { result } = renderPlanner();
    act(() => {
      void result.current.handleGenerateFromHistory();
    });
    await waitFor(() => expect(pendingFor('/routes/generate/alternatives')).toHaveLength(1));

    act(() => result.current.handleAddWaypoint(D));
    await answer(pendingFor('/routes/generate/alternatives')[0]!, [suggestion('Weekend Loop', [A, B, A])]);

    expect(result.current.waypoints).toEqual([D]);
    expect(result.current.generatedAlternatives).toEqual([]);
    expect(result.current.isGenerating).toBe(false);
  });
});
