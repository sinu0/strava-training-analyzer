import { Box, Typography } from '@mui/material';
import { useMemo } from 'react';
import { CircleMarker, Polyline, Tooltip } from 'react-leaflet';

import { EmptyValue, MapFrame, useTokens } from '@/ui';
import LeafletMap from '@/ui/LeafletMap';
import { decodePolyline } from '@/utils/map';

import { segmentComponentsMessages } from './messages';

interface RouteItem {
  id: string | number;
  label: string;
  polyline?: string | null;
  positions?: [number, number][];
  color?: string;
  weight?: number;
  interactive?: boolean;
}

interface SegmentRouteMapProps {
  routes: RouteItem[];
  highlightedId?: string | number | null;
  markers?: { id: string | number; position: [number, number]; color: string }[];
  onOpen?: (id: string | number) => void;
  height?: number;
  ariaLabel?: string;
}

export default function SegmentRouteMap({
  routes,
  highlightedId,
  markers = [],
  onOpen,
  height = 340,
  ariaLabel,
}: SegmentRouteMapProps) {
  const t = segmentComponentsMessages.useT();
  const tokens = useTokens();
  const resolvedAriaLabel = ariaLabel ?? t('routeMap.defaultAriaLabel');
  const decoded = useMemo(() => routes.map(route => ({
    ...route,
    positions: route.positions ?? (route.polyline ? decodePolyline(route.polyline) : []),
  })).filter(route => route.positions.length > 1), [routes]);
  const allPositions = useMemo(() => decoded.flatMap(route => route.positions), [decoded]);
  const fit = useMemo(() => ({ bounds: allPositions, padding: 24, maxZoom: 16 }), [allPositions]);

  if (allPositions.length < 2) {
    return (
      <Box sx={{ height, display: 'grid', placeItems: 'center' }}>
        <Typography component="div"><EmptyValue label={t('routeMap.emptyGeometry')} showLabel /></Typography>
      </Box>
    );
  }

  return (
    <MapFrame role="region" aria-label={resolvedAriaLabel} rounded sx={{ height }}>
      <LeafletMap center={allPositions[0]} zoom={14} fit={fit}>
        {decoded.map((route) => {
          const active = route.interactive !== false && String(route.id) === String(highlightedId);
          return (
            <Polyline
              key={route.id}
              positions={route.positions}
              pathOptions={{ color: active ? tokens.map.highlight : route.color ?? tokens.chart.primary, weight: active ? 8 : route.weight ?? 5, opacity: active ? 1 : route.interactive === false ? 0.5 : 0.82 }}
              eventHandlers={onOpen && route.interactive !== false ? { click: () => onOpen(route.id) } : undefined}
            ><Tooltip>{route.label}</Tooltip></Polyline>
          );
        })}
        {markers.map(marker => <CircleMarker key={marker.id} center={marker.position} radius={7} pathOptions={{ color: marker.color, fillOpacity: 1 }} />)}
      </LeafletMap>
    </MapFrame>
  );
}
