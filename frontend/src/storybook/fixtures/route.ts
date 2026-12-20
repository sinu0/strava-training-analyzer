import type { RoutePlannerViewState } from '@/features/routes/RoutePlannerView';
import type { ElevationPoint, GeneratedRouteSuggestion, PlannedRoute, RoutePlanningPreferences, RoutePreview } from '@/types/route';

/** A 12 km ride west out of Kraków along the Vistula — small enough to render fast. */
export const routePolyline: [number, number][] = [
  [50.0614, 19.9366], [50.058, 19.925], [50.053, 19.91], [50.049, 19.895],
  [50.045, 19.88], [50.042, 19.865], [50.038, 19.85],
];

export const routeWaypoints: [number, number][] = [routePolyline[0]!, routePolyline[3]!, routePolyline[6]!];

export const elevationPoints: ElevationPoint[] = [
  { distance: 0, elevation: 205, gradient: 0 },
  { distance: 2000, elevation: 212, gradient: 0.4 },
  { distance: 4000, elevation: 238, gradient: 1.3 },
  { distance: 6000, elevation: 274, gradient: 1.8 },
  { distance: 8000, elevation: 301, gradient: 1.4 },
  { distance: 10000, elevation: 266, gradient: -1.8 },
  { distance: 12000, elevation: 219, gradient: -2.4 },
];

export const routePreferences: RoutePlanningPreferences = {
  trafficPreference: 'quieter',
  surfacePreference: 'asphalt',
  distancePreference: 'balanced',
  climbPreference: 'balanced',
  familiarRoadsPreference: 'prefer',
  cycleRoutePreference: 'prefer',
};

export const routePreview: RoutePreview = {
  polyline: routePolyline,
  distanceM: 12_400,
  elevationGainM: 118,
  estimatedTimeSec: 1_740,
  estimatedTss: 24,
  provider: 'brouter',
  profile: 'safety',
  pavedDistanceM: 11_200,
  unpavedDistanceM: 1_200,
  cyclewayDistanceM: 6_300,
  quietDistanceM: 8_900,
  familiarDistanceM: 7_400,
  cycleRouteDistanceM: 5_100,
  notices: [],
};

export const generatedAlternatives: GeneratedRouteSuggestion[] = [
  { waypoints: routeWaypoints, preview: routePreview, sourceName: 'Tyniec loop', sourceType: 'history', strategy: 'Reversed favourite loop', style: 'balanced', seed: 11 },
  { waypoints: routeWaypoints, preview: { ...routePreview, distanceM: 18_900, elevationGainM: 240 }, sourceName: 'Bielany climb', sourceType: 'history', strategy: 'Extended with a climb', style: 'harder', seed: 12 },
];

export const savedRoutes: PlannedRoute[] = [
  {
    id: 'route-1', name: 'Tyniec loop', description: 'Easy recovery spin along the river',
    waypoints: routeWaypoints.map(([lat, lng], index) => ({ index, lat, lng })),
    polyline: routePolyline, totalDistanceM: 12_400, totalElevationGainM: 118, totalElevationLossM: 112,
    estimatedTimeSec: 1_740, estimatedTss: 24, createdAt: '2026-10-02T08:00:00Z', updatedAt: '2026-10-02T08:00:00Z',
  },
  {
    id: 'route-2', name: 'Ojców valley', waypoints: [], polyline: [], totalDistanceM: 64_800,
    totalElevationGainM: 820, totalElevationLossM: 815, estimatedTimeSec: 9_200, estimatedTss: 118,
    createdAt: '2026-09-14T07:30:00Z', updatedAt: '2026-09-20T07:30:00Z',
  },
];

/** `RoutePlannerView` state: a drawn 12 km route, default generator settings, two saved routes; callbacks are no-ops. */
export function plannerState(overrides: Partial<RoutePlannerViewState> = {}): RoutePlannerViewState {
  const noop = () => undefined;
  return {
    waypoints: routeWaypoints, routeName: 'Tyniec loop', routeDesc: '', isRouting: false, createRoutePending: false,
    totalDistance: 12_400, totalGain: 118, estimatedTimeSec: 1_740, estimatedTss: 24, routeProviderLabel: 'Valhalla',
    routeWeatherStops: [], savedRoutes, routesLoading: false, selectedRouteId: null,
    mapVariant: 'standard', showWeather: false, showCycleRoutes: true, routingPreferences: routePreferences, routePreview,
    generatorDistanceKm: 40, generatorStyle: 'balanced', generatorVariationLevel: 35, generatorElevationM: null, isGenerating: false,
    generationInfo: null, generationError: null, defaultGeneratorDistanceKm: 40, defaultGeneratorVariation: 35,
    setRouteName: noop, setRouteDesc: noop, setMapVariant: noop, setShowWeather: noop, setShowCycleRoutes: noop, setRoutingPreferences: noop,
    setGeneratorDistanceKm: noop, setGeneratorStyle: noop, setGeneratorVariationLevel: noop, setGeneratorElevationM: noop,
    handleUndo: noop, handleClear: noop, handleSave: noop, handleSelectRoute: noop, handleDeleteRoute: noop, handleExportGpx: noop,
    handleGenerateFromHistory: async () => undefined,
    ...overrides,
  };
}
