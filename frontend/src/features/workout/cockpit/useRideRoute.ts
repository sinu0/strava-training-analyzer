import { useQuery } from '@tanstack/react-query';

import apiClient from '@/api/client';
import type { ActivityStreams, ActivityV2Detail } from '@/features/history/types';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { fetchElevationProfile } from '@/hooks/useRoutePlanner';
import type { PlannedRoute } from '@/types/route';
import { decodePolyline } from '@/utils/map';

import { toRoutePoints, type RideRoute } from '../routeRide';

/** The route picked last; the label keeps an older ride readable after it leaves the list. */
interface RouteChoice {
  id: string;
  label: string;
}

async function loadRoute(id: string, signal: AbortSignal): Promise<RideRoute> {
  const [kind, key] = [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)];
  if (kind === 'saved') {
    const { data } = await apiClient.get<PlannedRoute[]>('/routes', { signal });
    const saved = data.find((route) => route.id === key);
    if (!saved) throw new Error('route deleted');
    const profile = await fetchElevationProfile(saved.polyline, 400, signal);
    return { id, line: profile.line, points: toRoutePoints(profile.points.map((p) => p.distance), profile.points.map((p) => p.elevation)) };
  }
  const [{ data: streams }, { data: ride }] = await Promise.all([
    apiClient.get<ActivityStreams>(`/v2/activities/${key}/streams`, { params: { series: 'altitude,distance', resolution: 2000 }, signal }),
    apiClient.get<ActivityV2Detail>(`/v2/activities/${key}`, { signal }),
  ]);
  return { id, line: ride.summaryPolyline ? decodePolyline(ride.summaryPolyline) : [], points: toRoutePoints(streams.distance ?? [], streams.altitude ?? []) };
}

const isRideable = (route: RideRoute | undefined) => route != null && route.points.length > 1;

/** The picked route of the route mode. Lives in the cockpit, not in the panel: media mode hides the panel, the trainer rides on. */
export function useRideRoute(enabled: boolean) {
  const [choice, setChoice] = useLocalStorage<RouteChoice | null>('workout-route', null);
  const id = choice?.id;
  const { data: route, isLoading, isError } = useQuery({
    queryKey: ['workout', 'ride-route', id],
    queryFn: ({ signal }) => loadRoute(id!, signal),
    enabled: enabled && id != null,
    // no elevation may only mean that the terrain service was down: picking the route again asks again
    staleTime: (query) => (isRideable(query.state.data) ? Infinity : 0),
  });
  return { choice, setChoice, route, rideable: isRideable(route), isLoading, isError };
}
