import { DEFAULT_MAP_TILE_VARIANT, type MapTileVariant } from '@/constants/mapTiles';
import type {
  GeneratedRouteStyle,
  GeneratedRouteSuggestion,
  PlannedRoute,
  RoutePlanningPreferences,
} from '@/types/route';

export const DEFAULT_ROUTE_PREFERENCES: RoutePlanningPreferences = {
  trafficPreference: 'quieter',
  surfacePreference: 'asphalt',
  distancePreference: 'balanced',
  climbPreference: 'balanced',
  familiarRoadsPreference: 'prefer',
  cycleRoutePreference: 'prefer',
};

export const DEFAULT_GENERATOR_DISTANCE_KM = 40;
export const DEFAULT_GENERATOR_VARIATION = 35;
export const DEFAULT_GENERATOR_STYLE: GeneratedRouteStyle = 'balanced';

export type RoutePoint = [number, number];

export interface RouteGenerationInfo {
  sourceName: string;
  sourceType: string;
  strategy: string;
  style: GeneratedRouteStyle;
  seed: number;
}

/** UI state only: the route, its elevation and generated loops are server data (`hooks/useRoutePlanner`). */
export interface RoutePlannerState {
  /** Waypoints as drawn (markers follow them at once). */
  waypoints: RoutePoint[];
  /** Waypoints the route is calculated for: add/drag commit them after a short pause, other edits at once. */
  routedWaypoints: RoutePoint[];
  routeName: string;
  routeDesc: string;
  highlightIdx: number | null;
  selectedRouteId: string | null;
  mapVariant: MapTileVariant;
  showWeather: boolean;
  showCycleRoutes: boolean;
  routingPreferences: RoutePlanningPreferences;
  generatorDistanceKm: number;
  generatorStyle: GeneratedRouteStyle;
  generatorVariationLevel: number;
  /** Optional climbing target of the loop generator (m); null = not sent. */
  generatorElevationM: number | null;
  generationInfo: RouteGenerationInfo | null;
  selectedAlternativeIndex: number;
}

export type RoutePlannerAction =
  | { type: 'set-waypoints'; waypoints: RoutePoint[]; commit: boolean }
  | { type: 'commit-waypoints' }
  | { type: 'set-route-name'; routeName: string }
  | { type: 'set-route-desc'; routeDesc: string }
  | { type: 'set-map-variant'; mapVariant: MapTileVariant }
  | { type: 'set-show-weather'; showWeather: boolean }
  | { type: 'set-show-cycle-routes'; showCycleRoutes: boolean }
  | { type: 'set-routing-preferences'; routingPreferences: RoutePlanningPreferences }
  | { type: 'set-generator-distance-km'; generatorDistanceKm: number }
  | { type: 'set-generator-style'; generatorStyle: GeneratedRouteStyle }
  | { type: 'set-generator-variation-level'; generatorVariationLevel: number }
  | { type: 'set-generator-elevation-m'; generatorElevationM: number | null }
  | { type: 'set-highlight-index'; highlightIdx: number | null }
  | { type: 'load-saved-route'; route: PlannedRoute; waypoints: RoutePoint[] }
  | { type: 'apply-generated-alternative'; suggestion: GeneratedRouteSuggestion; alternativeIndex: number }
  | { type: 'clear-route' };

export function createRoutePlannerInitialState(showWeather: boolean): RoutePlannerState {
  return {
    waypoints: [],
    routedWaypoints: [],
    routeName: '',
    routeDesc: '',
    highlightIdx: null,
    selectedRouteId: null,
    mapVariant: DEFAULT_MAP_TILE_VARIANT,
    showWeather,
    showCycleRoutes: true,
    routingPreferences: DEFAULT_ROUTE_PREFERENCES,
    generatorDistanceKm: DEFAULT_GENERATOR_DISTANCE_KM,
    generatorStyle: DEFAULT_GENERATOR_STYLE,
    generatorVariationLevel: DEFAULT_GENERATOR_VARIATION,
    generatorElevationM: null,
    generationInfo: null,
    selectedAlternativeIndex: 0,
  };
}

export function routePlannerReducer(
  state: RoutePlannerState,
  action: RoutePlannerAction,
): RoutePlannerState {
  switch (action.type) {
    case 'set-waypoints':
      // editing the drawn route leaves the generated loop behind
      return {
        ...state,
        waypoints: action.waypoints,
        routedWaypoints: action.commit ? action.waypoints : state.routedWaypoints,
        generationInfo: null,
        selectedAlternativeIndex: 0,
      };
    case 'commit-waypoints':
      return { ...state, routedWaypoints: state.waypoints };
    case 'set-route-name':
      return { ...state, routeName: action.routeName };
    case 'set-route-desc':
      return { ...state, routeDesc: action.routeDesc };
    case 'set-map-variant':
      return { ...state, mapVariant: action.mapVariant };
    case 'set-show-weather':
      return { ...state, showWeather: action.showWeather };
    case 'set-show-cycle-routes':
      return { ...state, showCycleRoutes: action.showCycleRoutes };
    case 'set-routing-preferences':
      // recalculate for the waypoints as drawn, not a pending drag
      return { ...state, routingPreferences: action.routingPreferences, routedWaypoints: state.waypoints };
    case 'set-generator-distance-km':
      return { ...state, generatorDistanceKm: action.generatorDistanceKm };
    case 'set-generator-style':
      return { ...state, generatorStyle: action.generatorStyle };
    case 'set-generator-variation-level':
      return { ...state, generatorVariationLevel: action.generatorVariationLevel };
    case 'set-generator-elevation-m':
      return { ...state, generatorElevationM: action.generatorElevationM };
    case 'set-highlight-index':
      return { ...state, highlightIdx: action.highlightIdx };
    case 'load-saved-route':
      return {
        ...state,
        generationInfo: null,
        selectedAlternativeIndex: 0,
        selectedRouteId: action.route.id,
        waypoints: action.waypoints,
        routedWaypoints: action.waypoints,
        routeName: action.route.name,
        routeDesc: action.route.description || '',
      };
    case 'apply-generated-alternative': {
      const waypoints = action.suggestion.waypoints ?? [];
      return {
        ...state,
        selectedRouteId: null,
        waypoints,
        routedWaypoints: waypoints,
        generationInfo: {
          sourceName: action.suggestion.sourceName,
          sourceType: action.suggestion.sourceType,
          strategy: action.suggestion.strategy,
          style: action.suggestion.style,
          seed: action.suggestion.seed,
        },
        selectedAlternativeIndex: action.alternativeIndex,
        routeName: `Inspiracja: ${action.suggestion.sourceName}`,
        routeDesc: action.suggestion.strategy,
      };
    }
    case 'clear-route':
      return {
        ...createRoutePlannerInitialState(state.showWeather),
        mapVariant: state.mapVariant,
        showCycleRoutes: state.showCycleRoutes,
        routingPreferences: state.routingPreferences,
        generatorDistanceKm: state.generatorDistanceKm,
        generatorStyle: state.generatorStyle,
        generatorVariationLevel: state.generatorVariationLevel,
        generatorElevationM: state.generatorElevationM,
      };
    default:
      return state;
  }
}
