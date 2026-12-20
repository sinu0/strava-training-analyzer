import {
  useQuery,
  useMutation,
  useQueryClient,
  useQueries,
  type UseQueryResult,
} from '@tanstack/react-query';

import apiClient from '@/api/client';
import { lookupElevation } from '@/api/externalApis';
import { STALE_SLOW } from '@/constants/queryConfig';
import { defineMessages } from '@/i18n';
import { toWeatherData, type WeatherData } from '@/types/analytics';
import type {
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

export async function fetchElevation(points: [number, number][]): Promise<number[]> {
  if (points.length === 0) return [];
  const mapped = points.map(([lat, lng]) => ({ lat, lng }));
  const elevations = await lookupElevation(mapped);
  // shortcut: any point without data hides the whole profile; keep partial data if routes cross no-data areas
  return elevations.every((e): e is number => e != null) ? elevations : [];
}

export async function fetchRoute(
  waypoints: [number, number][],
  preferences: RoutePlanningPreferences,
): Promise<RoutePreview> {
  if (waypoints.length < 2) {
    return {
      polyline: waypoints,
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
    };
  }
  try {
    const { data } = await apiClient.post<RoutePreview>('/routes/preview', {
      waypoints,
      preferences,
    });
    return data;
  } catch {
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
      notices: [t('routingFallback')],
    };
  }
}

export async function generateRouteAlternativesFromHistory(
  request: GeneratedRouteRequest,
): Promise<GeneratedRouteSuggestion[]> {
  const { data } = await apiClient.post<GeneratedRouteSuggestion[]>('/routes/generate/alternatives', request);
  return data;
}
