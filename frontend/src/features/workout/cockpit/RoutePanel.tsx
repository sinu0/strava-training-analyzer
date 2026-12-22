import RouteOutlinedIcon from '@mui/icons-material/RouteOutlined';
import { Alert, Box, Button, Stack } from '@mui/material';
import { memo, useMemo } from 'react';
import { CircleMarker, Polyline } from 'react-leaflet';

import { useHistoryActivities } from '@/features/history/useHistory';
import { useRoutes } from '@/hooks/useRoutePlanner';
import { getLocale } from '@/i18n';
import { ElevationProfile, FilterSelect, LoadingState } from '@/ui';
import LeafletMap from '@/ui/LeafletMap';
import MapFrame from '@/ui/MapFrame';
import { useTokens } from '@/ui/tokens';
import { getRouteBounds } from '@/utils/map';

import { cockpitMessages } from './messages';
import { positionOnLine, routeLength } from '../routeRide';

import type { useRideRoute } from './useRideRoute';

const RIDES = { sportType: 'rides', page: 0, size: 100 };

export interface RoutePanelProps {
  /** Distance ridden on the route. */
  meters: number;
  ride: ReturnType<typeof useRideRoute>;
  onRestart(): void;
}

/** Route mode of the cockpit: pick a saved route or a past outdoor ride, then follow yourself on its profile and map. */
function RoutePanel({ meters, ride, onRestart }: RoutePanelProps) {
  const t = cockpitMessages.useT();
  const tokens = useTokens();
  const routes = useRoutes();
  const rides = useHistoryActivities(RIDES);
  const { choice, setChoice, route, rideable, isLoading, isError } = ride;
  const id = choice?.id;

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
  const here = route && rideable ? positionOnLine(route.line, meters / routeLength(route.points)) : null;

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
          {route && here ? (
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
