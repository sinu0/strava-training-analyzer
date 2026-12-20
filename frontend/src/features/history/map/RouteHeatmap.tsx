import { Box, Stack, Typography, CircularProgress } from '@mui/material';
import { useMemo } from 'react';
import { TileLayer } from 'react-leaflet';

import { routePlannerControlsMessages } from '@/components/route-planner/messages';
import { useRouteHeatmap } from '@/hooks/useActivities';
import ColorRamp from '@/ui/ColorRamp';
import LeafletMap from '@/ui/LeafletMap';
import MapOverlay from '@/ui/MapOverlay';
import { useTokens } from '@/ui/tokens';

const DEFAULT_CENTER: [number, number] = [50.0647, 19.945];

// ── StatsOverlay ──────────────────────────────────────────────────────────────
interface StatsOverlayProps {
  routeCount: number;
  totalDistanceKm: number;
  uniqueKm: number;
  maxCount: number;
  pendingCount: number;
  rebuilding: boolean;
}

function StatsOverlay({ routeCount, totalDistanceKm, uniqueKm, maxCount, pendingCount, rebuilding }: StatsOverlayProps) {
  const t = routePlannerControlsMessages.useT();
  const rows = [
    { label: t('heatmap.total'), value: `${Math.round(totalDistanceKm)} km` },
    { label: t('heatmap.uniqueRoads'), value: `~${Math.round(uniqueKm)} km` },
    { label: t('heatmap.routes'), value: String(routeCount) },
    { label: t('heatmap.maxFrequency'), value: `${maxCount}×` },
  ];

  return (
    <MapOverlay data-testid="heatmap-stats" placement="bottom-left" minWidth={160}>
      <Stack spacing={0.5}>
        {rows.map(({ label, value }) => (
          <Stack key={label} direction="row" spacing={2} sx={{ justifyContent: 'space-between' }}>
            <Typography color="text.secondary" variant="caption">{label}</Typography>
            <Typography color="primary.main" variant="caption">{value}</Typography>
          </Stack>
        ))}
        {pendingCount > 0 || rebuilding ? (
          <Stack data-testid="heatmap-pending" role="status" direction="row" spacing={1} sx={{ alignItems: 'center', pt: 0.5 }}>
            <CircularProgress size={10} color="primary" />
            <Typography color="text.secondary" variant="caption">
              {pendingCount > 0 ? t('heatmap.pending', { count: pendingCount }) : t('heatmap.rebuilding')}
            </Typography>
          </Stack>
        ) : null}
      </Stack>
    </MapOverlay>
  );
}

function LegendOverlay() {
  const t = routePlannerControlsMessages.useT();
  const tokens = useTokens();
  return (
    <MapOverlay placement="top-right" title={t('heatmap.intensityTitle')} minWidth={220}>
      <ColorRamp colors={tokens.map.densityStops.map(stop => stop.color)} scale={[t('heatmap.lessOften'), t('heatmap.moreOften')]} />
    </MapOverlay>
  );
}

// ── RouteHeatmap (default export) ─────────────────────────────────────────────
export default function RouteHeatmap() {
  const t = routePlannerControlsMessages.useT();
  const { data, isLoading } = useRouteHeatmap();
  const bounds = data?.bounds;
  const fit = useMemo(
    () => (bounds ? { bounds: [[bounds.south, bounds.west], [bounds.north, bounds.east]] as [[number, number], [number, number]], padding: 30 } : null),
    [bounds],
  );

  if (isLoading) {
    return (
      <Box
        data-testid="heatmap-loading"
        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', minHeight: 500 }}
      >
        <Stack spacing={2} sx={{
          alignItems: "center"
        }}>
          <CircularProgress size={40} color="primary" />
          <Typography color="text.secondary" variant="body2">
            {t('heatmap.loadingMap')}
          </Typography>
        </Stack>
      </Box>
    );
  }

  const rebuilding = data?.status === 'rebuilding';
  // Empty only when nothing is drawn and nothing is on its way; otherwise keep the map usable.
  if (!data || (data.segmentCount === 0 && data.pendingCount === 0 && !rebuilding)) {
    return (
      <Box
        data-testid="heatmap-empty"
        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', minHeight: 500 }}
      >
        <Stack spacing={1} sx={{
          alignItems: "center"
        }}>
          <Typography color="text.secondary" variant="h6">{t('heatmap.emptyTitle')}</Typography>
          <Typography color="text.secondary" variant="body2">
            {t('heatmap.emptyDescription')}
          </Typography>
        </Stack>
      </Box>
    );
  }

  return (
    <Box
      data-testid="route-heatmap"
      style={{ height: '72vh' }}
      sx={{ position: 'relative', minHeight: 500, maxHeight: 720 }}
    >
      <LeafletMap center={DEFAULT_CENTER} zoom={10} tile="standard" fit={fit}>
        <TileLayer
          url={`/api/activities/heatmap/tile/{z}/{x}/{y}.png?v=${data.version}`}
          opacity={0.85}
          maxZoom={18}
        />
      </LeafletMap>
      <StatsOverlay
        routeCount={data.routeCount}
        totalDistanceKm={data.totalDistanceKm}
        uniqueKm={data.uniqueKm}
        maxCount={data.maxCount}
        pendingCount={data.pendingCount}
        rebuilding={rebuilding}
      />
      <LegendOverlay />
    </Box>
  );
}
