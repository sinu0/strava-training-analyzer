import {
  useQuery,
  useMutation,
  useQueryClient,
  useQueries,
  keepPreviousData,
  type UseQueryResult,
} from '@tanstack/react-query';
import { useMemo } from 'react';

import apiClient from '@/api/client';
import { lookupElevation } from '@/api/externalApis';
import { STALE_SLOW } from '@/constants/queryConfig';
import { defineMessages } from '@/i18n';
import { toWeatherData, type WeatherData } from '@/types/analytics';
import type {
  ElevationPoint,
  PlannedRoute,
  CreateRouteRequest,
  GeneratedRouteRequest,
  GeneratedRouteSuggestion,
  RoutePlanningPreferences,
  RoutePreview,
} from '@/types/route';
import type { RouteWeatherStop } from '@/utils/routePlannerMap';

const { t } = defineMessages({
  pl: { routingFallback: 'Nie udało się pobrać routingu — pokazano prostą linię między punktami.' },
  en: { routingFallback: 'Could not fetch routing — showing a straight line between points.' },
});

export function useRoutes() {
  return useQuery<PlannedRoute[]>({
    queryKey: ['routes'],
    queryFn: async () => {
      const { data } = await apiClient.get<PlannedRoute[]>('/routes');
      return data;
    },
  });
}

export function useCreateRoute() {
  const queryClient = useQueryClient();
  return useMutation<PlannedRoute, Error, CreateRouteRequest>({
    mutationFn: async (request) => {
      const { data } = await apiClient.post<PlannedRoute>('/routes', request);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['routes'] });
    },
  });
}

export function useDeleteRoute() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: async (id) => {
      await apiClient.delete(`/routes/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['routes'] });
    },
  });
}

export function useExportGpx() {
  return useMutation<Blob, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.get(`/routes/${id}/gpx`, {
        responseType: 'blob',
        notifyWhenUnreachable: true,
      });
      return data;
    },
  });
}

export function useRouteWeather(
  stops: RouteWeatherStop[],
  enabled: boolean,
): UseQueryResult<WeatherData | null>[] {
  return useQueries({
    queries: stops.map((stop) => ({
      queryKey: ['routeWeather', stop.id, stop.position[0], stop.position[1]],
      queryFn: async () => {
        const { data } = await apiClient.get<WeatherData>('/weather/current', {
          params: {
            lat: stop.position[0],
            lon: stop.position[1],
          },
        });
        return toWeatherData(data);
      },
      enabled,
      staleTime: STALE_SLOW,
    })),
  }) as UseQueryResult<WeatherData | null>[];
}

export async function fetchElevation(points: [number, number][], signal?: AbortSignal): Promise<number[]> {
  if (points.length === 0) return [];
  const mapped = points.map(([lat, lng]) => ({ lat, lng }));
  const elevations = await lookupElevation(mapped, signal);
  // shortcut: any point without data hides the whole profile; keep partial data if routes cross no-data areas
  return elevations.every((e): e is number => e != null) ? elevations : [];
}

type RoutePoint = [number, number];

function manualPreview(waypoints: RoutePoint[], notices: string[]): RoutePreview {
  return {
    polyline: waypoints,
    distanceM: 0,
    elevationGainM: 0,
    estimatedTimeSec: 0,
    estimatedTss: 0,
    provider: 'MANUAL',
    profile: 'manual',
    pavedDistanceM: null,
    unpavedDistanceM: null,
    cyclewayDistanceM: null,
    quietDistanceM: null,
    notices,
  };
}

async function fetchRoute(
  waypoints: RoutePoint[],
  preferences: RoutePlanningPreferences,
  signal: AbortSignal,
): Promise<RoutePreview> {
  try {
    const { data } = await apiClient.post<RoutePreview>('/routes/preview', { waypoints, preferences }, { signal });
    return data;
  } catch {
    return manualPreview(waypoints, [t('routingFallback')]);
  }
}

export const routePreviewKey = (waypoints: RoutePoint[], preferences: RoutePlanningPreferences) =>
  ['routePreview', waypoints, preferences] as const;

/**
 * Route for exactly these waypoints and preferences. A newer key supersedes (and aborts) an older request, so a
 * slow old response can never replace the current route; the previous route stays visible while recalculating.
 */
export function useRoutePreview(waypoints: RoutePoint[], preferences: RoutePlanningPreferences) {
  return useQuery({
    queryKey: routePreviewKey(waypoints, preferences),
    queryFn: ({ signal }) => fetchRoute(waypoints, preferences, signal),
    // under two waypoints there is nothing to route: answer synchronously, so the previous route never lingers
    initialData: waypoints.length < 2 ? manualPreview(waypoints, []) : undefined,
    placeholderData: (previous) => (previous && previous.polyline.length > 1 ? previous : undefined),
    staleTime: Infinity,
  });
}

function distanceM([lat1, lon1]: RoutePoint, [lat2, lon2]: RoutePoint): number {
  const toRad = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * toRad) / 2) ** 2
    + Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(((lon2 - lon1) * toRad) / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function samplePoints(points: RoutePoint[], maxCount: number): RoutePoint[] {
  if (points.length <= maxCount) return points;
  const step = (points.length - 1) / (maxCount - 1);
  return Array.from({ length: maxCount }, (_, index) => points[Math.round(index * step)]!);
}

export interface RouteElevationProfile {
  /** Raw elevations of the sampled line (saved with the route). */
  elevations: number[];
  points: ElevationPoint[];
  /** Climb summed from the samples (m). */
  gain: number;
}

const NO_ELEVATION: RouteElevationProfile = { elevations: [], points: [], gain: 0 };

function toElevationProfile(line: RoutePoint[], elevations: number[]): RouteElevationProfile {
  let distance = 0;
  const points = line.length < 2 || elevations.length < 2 ? [] : elevations.slice(0, line.length).map((elevation, index) => {
    const step = index > 0 ? distanceM(line[index - 1]!, line[index]!) : 0;
    distance += step;
    const gradient = step > 0 ? ((elevation - elevations[index - 1]!) / step) * 100 : 0;
    return { distance, elevation, gradient };
  });
  const gain = elevations.reduce((sum, elevation, index) => sum + (index > 0 ? Math.max(0, elevation - elevations[index - 1]!) : 0), 0);
  return { elevations, points, gain };
}

/** Elevation profile of a line thinned to `maxPoints` (the lookup takes up to 500), with the thinned line. */
export async function fetchElevationProfile(line: RoutePoint[], maxPoints: number, signal?: AbortSignal) {
  const sampled = samplePoints(line, maxPoints);
  return { line: sampled, ...toElevationProfile(sampled, await fetchElevation(sampled, signal)) };
}

/** Elevation profile of the drawn line (sampled to 100 points), keyed by that line; the previous profile stays while loading. */
export function useRouteElevation(line: RoutePoint[]): RouteElevationProfile {
  const sampled = useMemo(() => samplePoints(line, 100), [line]);
  const enabled = sampled.length > 1;
  const query = useQuery({
    queryKey: ['routeElevation', sampled],
    queryFn: async ({ signal }) => toElevationProfile(sampled, await fetchElevation(sampled, signal)),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: Infinity,
  });
  return enabled ? query.data ?? NO_ELEVATION : NO_ELEVATION;
}

export function useGenerateRouteAlternatives() {
  return useMutation<GeneratedRouteSuggestion[], Error, GeneratedRouteRequest>({
    mutationFn: async (request) => {
      const { data } = await apiClient.post<GeneratedRouteSuggestion[]>('/routes/generate/alternatives', request);
      return data;
    },
  });
}
