import RouteOutlinedIcon from '@mui/icons-material/RouteOutlined';
import { Box, Stack, Typography } from '@mui/material';

import MapFrame from './MapFrame';
import { useTokens } from './tokens';

export interface RouteTraceProps {
  /** SVG path in a 0–100 box (see `toRouteGeometry`); null when the ride has no GPS. */
  path: string | null;
  start?: [number, number];
  /** `panel` only: the finish marker. */
  end?: [number, number];
  ariaLabel: string;
  /** `thumb` — small trace for lists; `panel` — framed map-like preview with a road backdrop and start/finish markers. */
  variant?: 'thumb' | 'panel';
  /** `thumb`: width and height of the box; `panel`: its height (fills the width). */
  width?: number;
  height?: number;
  /** `panel` without a route: the caption under the icon. */
  emptyLabel?: string;
  'data-testid'?: string;
}

/** Map-less route trace in the accent (history list, Today); a quiet route icon without GPS. */
export default function RouteTrace({ path, start, end, ariaLabel, variant = 'thumb', width = 72, height, emptyLabel, 'data-testid': testId }: RouteTraceProps) {
  const tokens = useTokens();
  if (variant === 'panel') {
    const { route: routeColor, road: roadColor, halo, endpoint } = tokens.map;
    return (
      <MapFrame role="img" aria-label={ariaLabel} data-testid={testId} surface="canvas"
        sx={{ height: height ?? 150, display: 'grid', placeItems: 'center', overflow: 'hidden', position: 'relative' }}>
        {path && start && end ? (
          <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
            <g fill="none" stroke={roadColor} strokeWidth="1.35" opacity="0.78" vectorEffect="non-scaling-stroke">
              <path d="M-6 18 C18 4 33 30 55 20 S87 3 108 17" />
              <path d="M-8 45 C17 32 29 61 47 52 S82 30 108 44" />
              <path d="M-4 73 C16 56 30 83 53 71 S83 58 105 74" />
              <path d="M18 -6 C29 15 19 32 31 49 S23 78 34 108" />
              <path d="M49 -4 C40 17 56 31 49 48 S60 80 55 108" />
              <path d="M78 -5 C67 19 81 35 73 55 S80 81 72 106" />
              <path d="M5 34 L92 68" strokeWidth="0.75" opacity="0.62" />
              <path d="M12 90 L88 15" strokeWidth="0.75" opacity="0.62" />
            </g>
            <path d={path} fill="none" stroke={halo} strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            <path d={path} fill="none" stroke={routeColor} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            <circle cx={start[0]} cy={start[1]} r="4.2" fill={routeColor} />
            <path d={`M ${start[0] - 1.5} ${start[1] + 1.9} L ${start[0] + 2.3} ${start[1]} L ${start[0] - 1.5} ${start[1] - 1.9} Z`} fill={endpoint} />
            <circle cx={end[0]} cy={end[1]} r="2.7" fill={endpoint} stroke={routeColor} strokeWidth="1.8" />
          </svg>
        ) : (
          <Stack spacing={0.5} sx={{ alignItems: 'center' }}>
            <RouteOutlinedIcon color="action" />
            {emptyLabel ? <Typography color="text.secondary" variant="caption">{emptyLabel}</Typography> : null}
          </Stack>
        )}
      </MapFrame>
    );
  }
  return (
    <Box role="img" aria-label={ariaLabel} data-testid={testId} sx={{ width, height: height ?? 52, flexShrink: 0, display: 'grid', placeItems: 'center', color: 'text.secondary' }}>
      {path ? (
        <svg viewBox="-4 -4 108 108" width="100%" height="100%" aria-hidden="true" preserveAspectRatio="xMidYMid meet">
          <path d={path} fill="none" stroke={tokens.chart.primary} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          {start ? <circle cx={start[0]} cy={start[1]} r="4" fill={tokens.chart.primary} /> : null}
        </svg>
      ) : <RouteOutlinedIcon aria-hidden />}
    </Box>
  );
}
