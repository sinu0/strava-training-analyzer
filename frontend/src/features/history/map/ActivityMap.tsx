import { Box, Typography } from '@mui/material';
import { useMemo } from 'react';
import { Polyline } from 'react-leaflet';

import { useI18n } from '@/i18n';
import type { GeoJsonFeature } from '@/types/activity';
import LeafletMap from '@/ui/LeafletMap';
import MapFrame from '@/ui/MapFrame';
import { useTokens } from '@/ui/tokens';
import {
  extractActivityRoutePositions,
  getRouteBounds,
} from '@/utils/map';

interface ActivityMapProps {
  geoJson?: GeoJsonFeature | null;
  latStream?: number[] | null;
  lngStream?: number[] | null;
  summaryPolyline?: string | null;
  minHeight?: number;
  interactive?: boolean;
  showAttribution?: boolean;
  preview?: boolean;
}

export default function ActivityMap({
  geoJson,
  latStream,
  lngStream,
  summaryPolyline,
  minHeight = 300,
  interactive = true,
  showAttribution = interactive,
  preview = false,
}: ActivityMapProps) {
  const { t } = useI18n();
  const tokens = useTokens();
  const positions = useMemo(
    () => extractActivityRoutePositions({ geoJson, latStream, lngStream, summaryPolyline }),
    [geoJson, latStream, lngStream, summaryPolyline],
  );

  const fit = useMemo(() => {
    const bounds = getRouteBounds(positions);
    return bounds ? { bounds, padding: 25, maxZoom: 15 } : null;
  }, [positions]);

  if (positions.length < 2) {
    return (
      <Box
        sx={{
          height: minHeight,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Typography color="text.secondary">{t('common.noMapData')}</Typography>
      </Box>
    );
  }

  return (
    <MapFrame
      data-testid="activity-map-shell"
      rounded={!preview}
      sx={{
        height: minHeight > 0 ? minHeight : '100%',
        minHeight: minHeight > 0 ? minHeight : 0,
      }}
    >
      <LeafletMap
        center={positions[Math.floor(positions.length / 2)] ?? [50.0, 19.9]}
        zoom={13}
        fit={fit}
        preferCanvas={true}
        zoomControl={interactive}
        dragging={interactive}
        touchZoom={interactive}
        doubleClickZoom={interactive}
        scrollWheelZoom={interactive}
        boxZoom={interactive}
        keyboard={interactive}
        attributionControl={showAttribution}
      >
        <Polyline
          positions={positions}
          pathOptions={{
            color: tokens.status.accent,
            weight: preview ? 4.5 : 4,
            opacity: 0.96,
          }}
        />
      </LeafletMap>
    </MapFrame>
  );
}
