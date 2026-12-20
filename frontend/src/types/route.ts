import type { ApiShape, Schemas } from '@/types/schema';
export type RouteWaypoint = ApiShape<Schemas['RouteWaypoint'], {
  elevationM?: number;
  label?: string;
}>;

export type PlannedRoute = ApiShape<Schemas['PlannedRoute'], {
  description?: string;
  waypoints: RouteWaypoint[];
  polyline: [number, number][];
}>;

export type RouteTrafficPreference = 'quieter' | 'balanced' | 'direct';
export type RouteSurfacePreference = 'asphalt' | 'balanced' | 'gravel';
export type RouteDistancePreference = 'shortest' | 'balanced' | 'longer';
export type RouteClimbPreference = 'flatter' | 'balanced' | 'hillier';
export type RouteAffinityPreference = 'off' | 'prefer' | 'strong';
export type GeneratedRouteStyle = 'balanced' | 'longer' | 'harder' | 'easier';

export type RoutePlanningPreferences = ApiShape<Schemas['RoutePlanningPreferences'], {
  trafficPreference: RouteTrafficPreference;
  surfacePreference: RouteSurfacePreference;
  distancePreference: RouteDistancePreference;
  climbPreference: RouteClimbPreference;
  familiarRoadsPreference: RouteAffinityPreference;
  cycleRoutePreference: RouteAffinityPreference;
}>;

export type RoutePreview = ApiShape<Schemas['RoutePreviewDto'], {
  polyline: [number, number][];
  pavedDistanceM?: number | null;
  unpavedDistanceM?: number | null;
  cyclewayDistanceM?: number | null;
  quietDistanceM?: number | null;
  familiarDistanceM?: number | null;
  cycleRouteDistanceM?: number | null;
}>;

export type GeneratedRouteRequest = ApiShape<Schemas['RouteGenerationRequestDto'], {
  startPoint: [number, number] | null;
  style: GeneratedRouteStyle;
  /** Climbing target in metres (0–5000); omitted = the style decides. */
  targetElevationM?: number;
  routePlanningPreferences: RoutePlanningPreferences;
}>;

export type GeneratedRouteSuggestion = ApiShape<Schemas['GeneratedRouteSuggestionDto'], {
  waypoints: [number, number][];
  preview: RoutePreview;
  style: GeneratedRouteStyle;
}>;

export type CreateRouteRequest = ApiShape<Schemas['CreateRouteRequest'], {
  description?: string;
  waypoints: RouteWaypoint[];
  polyline: [number, number][];
}>;

export interface ElevationPoint {
  distance: number;
  elevation: number;
  gradient: number;
}
