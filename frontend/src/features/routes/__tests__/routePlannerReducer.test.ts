import { describe, expect, it } from 'vitest';

import {
  createRoutePlannerInitialState,
  routePlannerReducer,
  type RoutePlannerState,
  type RoutePoint,
} from '@/features/routes/routePlannerReducer';

describe('routePlannerReducer', () => {
  it('applies generated alternatives and keeps selected index in sync', () => {
    const initialState = createRoutePlannerInitialState(false);

    const nextState = routePlannerReducer(initialState, {
      type: 'apply-generated-alternative',
      suggestion: {
        waypoints: [
          [50.06, 19.94],
          [50.08, 19.99],
        ],
        preview: {
          polyline: [
            [50.06, 19.94],
            [50.08, 19.99],
          ],
          distanceM: 38_000,
          elevationGainM: 420,
          estimatedTimeSec: 5_100,
          estimatedTss: 98,
          provider: 'BRouter',
          profile: 'safety',
          pavedDistanceM: 25_000,
          unpavedDistanceM: 3_000,
          cyclewayDistanceM: 9_000,
          quietDistanceM: 21_000,
          notices: [],
        },
        sourceName: 'Weekend Loop',
        sourceType: 'planned-route',
        strategy: 'Wariant bazowy',
        style: 'balanced',
        seed: 123,
      },
      alternativeIndex: 1,
    });

    expect(nextState.waypoints).toEqual([
      [50.06, 19.94],
      [50.08, 19.99],
    ]);
    expect(nextState.routedWaypoints).toEqual(nextState.waypoints);
    expect(nextState.routeName).toBe('Inspiracja: Weekend Loop');
    expect(nextState.routeDesc).toBe('Wariant bazowy');
    expect(nextState.selectedAlternativeIndex).toBe(1);
    expect(nextState.generationInfo).toEqual({
      sourceName: 'Weekend Loop',
      sourceType: 'planned-route',
      strategy: 'Wariant bazowy',
      style: 'balanced',
      seed: 123,
    });
  });

  it('clears route-specific state without losing generator defaults', () => {
    const initialState: RoutePlannerState = {
      ...createRoutePlannerInitialState(true),
      waypoints: [[50.06, 19.94] as RoutePoint],
      routeName: 'Test',
      routeDesc: 'Opis',
      selectedRouteId: 'route-1',
      highlightIdx: 7,
      generationInfo: {
        sourceName: 'Alt',
        sourceType: 'activity',
        strategy: 'Alt',
        style: 'balanced' as const,
        seed: 1,
      },
    };

    const nextState = routePlannerReducer(initialState, {
      type: 'clear-route',
    });

    expect(nextState.waypoints).toEqual([]);
    expect(nextState.routeName).toBe('');
    expect(nextState.routeDesc).toBe('');
    expect(nextState.selectedRouteId).toBeNull();
    expect(nextState.highlightIdx).toBeNull();
    expect(nextState.generationInfo).toBeNull();
    expect(nextState.showWeather).toBe(true);
    expect(nextState.generatorDistanceKm).toBe(40);
    expect(nextState.generatorVariationLevel).toBe(35);
  });

  it('commits add/drag edits to the routed waypoints only on commit, other edits at once', () => {
    const a: RoutePoint = [50.06, 19.94];
    const b: RoutePoint = [50.08, 19.99];
    const dragged = routePlannerReducer(createRoutePlannerInitialState(false), { type: 'set-waypoints', waypoints: [a, b], commit: false });
    expect(dragged.waypoints).toEqual([a, b]);
    expect(dragged.routedWaypoints).toEqual([]);
    expect(routePlannerReducer(dragged, { type: 'commit-waypoints' }).routedWaypoints).toEqual([a, b]);

    const removed = routePlannerReducer(dragged, { type: 'set-waypoints', waypoints: [a], commit: true });
    expect(removed.routedWaypoints).toEqual([a]);

    const gravel = routePlannerReducer(dragged, {
      type: 'set-routing-preferences',
      routingPreferences: { ...dragged.routingPreferences, surfacePreference: 'gravel' },
    });
    expect(gravel.routedWaypoints).toEqual([a, b]);
  });

  it('shows cycle routes by default, toggles them and keeps the choice on clear', () => {
    const initialState = createRoutePlannerInitialState(false);
    expect(initialState.showCycleRoutes).toBe(true);
    expect(initialState.routingPreferences.familiarRoadsPreference).toBe('prefer');
    expect(initialState.routingPreferences.cycleRoutePreference).toBe('prefer');

    const hidden = routePlannerReducer(initialState, { type: 'set-show-cycle-routes', showCycleRoutes: false });
    expect(hidden.showCycleRoutes).toBe(false);
    expect(routePlannerReducer(hidden, { type: 'clear-route' }).showCycleRoutes).toBe(false);
  });

  it('keeps the target elevation when the route is cleared', () => {
    const withTarget = routePlannerReducer(createRoutePlannerInitialState(false), { type: 'set-generator-elevation-m', generatorElevationM: 900 });
    expect(withTarget.generatorElevationM).toBe(900);
    expect(routePlannerReducer(withTarget, { type: 'clear-route' }).generatorElevationM).toBe(900);
  });
});
