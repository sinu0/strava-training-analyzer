import RouteOutlinedIcon from '@mui/icons-material/RouteOutlined';
import { Alert, Box, Button, Stack } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { memo, useEffect, useMemo } from 'react';
import { CircleMarker, Polyline } from 'react-leaflet';

import apiClient from '@/api/client';
import type { ActivityStreams, ActivityV2Detail } from '@/features/history/types';
import { useHistoryActivities } from '@/features/history/useHistory';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { fetchElevationProfile, useRoutes } from '@/hooks/useRoutePlanner';
import { getLocale } from '@/i18n';
import type { PlannedRoute } from '@/types/route';
import { ElevationProfile, FilterSelect, LoadingState } from '@/ui';
import LeafletMap from '@/ui/LeafletMap';
import MapFrame from '@/ui/MapFrame';
import { useTokens } from '@/ui/tokens';
import { decodePolyline, getRouteBounds } from '@/utils/map';

import { cockpitMessages } from './messages';
import { positionOnLine, routeLength, toRoutePoints, type RideRoute } from '../routeRide';

/** The route picked last; the label keeps an older ride readable after it leaves the list. */
interface RouteChoice {
  id: string;
  label: string;
}

const RIDES = { sportType: 'rides', page: 0, size: 100 };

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

export interface RoutePanelProps {
  /** Distance ridden on the route. */
  meters: number;
  onRoute(route: RideRoute | null): void;
  onRestart(): void;
}

/** Route mode of the cockpit: pick a saved route or a past outdoor ride, then follow yourself on its profile and map. */
function RoutePanel({ meters, onRoute, onRestart }: RoutePanelProps) {
  const t = cockpitMessages.useT();
  const tokens = useTokens();
  const [choice, setChoice] = useLocalStorage<RouteChoice | null>('workout-route', null);
  const routes = useRoutes();
  const rides = useHistoryActivities(RIDES);
  const id = choice?.id;
  const { data: route, isLoading, isError } = useQuery({
    queryKey: ['workout', 'ride-route', id],
    queryFn: ({ signal }) => loadRoute(id!, signal),
    enabled: id != null,
    staleTime: Infinity,
    // the panel unmounts in media mode: coming back must not drop the slope while the route loads again
    gcTime: Infinity,
  });
  const rideable = route != null && route.points.length > 1;
  useEffect(() => { onRoute(rideable ? route : null); }, [rideable, route, onRoute]);

  const options = useMemo(() => {
    const km = new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 });
    const listed = [
      ...(routes.data ?? []).map((r) => ({ value: `saved:${r.id}`, label: t('route.saved', { name: r.name, km: km.format(r.totalDistanceM / 1000) }) })),
      ...(rides.data?.items ?? []).filter((r) => !r.indoor && r.summaryPolyline && r.distanceM).map((r) => ({
        value: `ride:${r.id}`,
        label: t('route.ride', {
          date: new Date(r.startedAt).toLocaleDateString(getLocale()), name: r.name, km: km.format(r.distanceM! / 1000), climb: Math.round(r.elevationGainM ?? 0),
        }),
      })),
    ];
    if (choice && !listed.some((o) => o.value === choice.id)) listed.unshift({ value: choice.id, label: choice.label });
    return listed;
  }, [routes.data, rides.data, choice, t]);

  const profile = useMemo(() => {
    if (!route) return [];
    const step = Math.max(1, Math.ceil(route.points.length / 300));
    return route.points.filter((_, i) => i % step === 0 || i === route.points.length - 1);
  }, [route]);
  const fit = useMemo(() => {
    const bounds = route ? getRouteBounds(route.line) : null;
    return bounds ? { bounds, padding: 15 } : null;
  }, [route]);
  const here = rideable ? positionOnLine(route.line, meters / routeLength(route.points)) : null;

  if (!options.length) return routes.isLoading || rides.isLoading ? <LoadingState /> : <Alert severity="info" sx={{ mt: 1.5 }}>{t('route.none')}</Alert>;
  return (
    <Stack spacing={1.5} sx={{ mt: 1.5 }}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <FilterSelect ariaLabel={t('route.pick')} icon={<RouteOutlinedIcon />} value={id ?? ''}
            options={id ? options : [{ value: '', label: t('route.placeholder') }, ...options]}
            onChange={(value) => { const picked = options.find((o) => o.value === value); if (picked) setChoice({ id: picked.value, label: picked.label }); }} />
        </Box>
        {rideable ? <Button size="small" onClick={onRestart} sx={{ flexShrink: 0 }}>{t('route.restart')}</Button> : null}
      </Stack>
      {isLoading ? <LoadingState message={t('route.loading')} /> : null}
      {isError ? <Alert severity="warning">{t('route.failed')}</Alert> : null}
      {route && !rideable ? <Alert severity="warning">{t('route.noElevation')}</Alert> : null}
      {rideable ? (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: here ? 'minmax(0, 1.4fr) minmax(0, 1fr)' : 'minmax(0, 1fr)' } }}>
          <Box role="img" aria-label={t('route.profile')}>
            <ElevationProfile points={profile} position={meters} emptyLabel={t('route.noElevation')} elevationLabel={t('route.elevation')} />
          </Box>
          {here ? (
            <MapFrame rounded role="img" aria-label={t('route.map')} sx={{ height: 180 }}>
              <LeafletMap center={here} zoom={12} fit={fit} preferCanvas scrollWheelZoom={false}>
                <Polyline positions={route.line} pathOptions={{ color: tokens.map.route, weight: 4 }} />
                <CircleMarker center={here} radius={7} pathOptions={{ color: tokens.map.halo, fillColor: tokens.map.endpoint, fillOpacity: 1, weight: 3 }} />
              </LeafletMap>
            </MapFrame>
          ) : null}
        </Box>
      ) : null}
    </Stack>
  );
}

export default memo(RoutePanel);
