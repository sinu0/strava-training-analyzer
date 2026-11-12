import RouteOutlinedIcon from '@mui/icons-material/RouteOutlined';
import { Box } from '@mui/material';

import { useTokens } from './tokens';

export interface RouteTraceProps {
  /** SVG path in a 0–100 box (see `toRouteGeometry`); null when the ride has no GPS. */
  path: string | null;
  start?: [number, number];
  ariaLabel: string;
  width?: number;
  height?: number;
}

/** Map-less route trace in the accent (history list); a quiet route icon without GPS. */
export default function RouteTrace({ path, start, ariaLabel, width = 72, height = 52 }: RouteTraceProps) {
  const tokens = useTokens();
  return (
    <Box role="img" aria-label={ariaLabel} sx={{ width, height, flexShrink: 0, display: 'grid', placeItems: 'center', color: 'text.secondary' }}>
      {path ? (
        <svg viewBox="-4 -4 108 108" width="100%" height="100%" aria-hidden="true" preserveAspectRatio="xMidYMid meet">
          <path d={path} fill="none" stroke={tokens.chart.primary} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          {start ? <circle cx={start[0]} cy={start[1]} r="4" fill={tokens.chart.primary} /> : null}
        </svg>
      ) : <RouteOutlinedIcon aria-hidden />}
    </Box>
  );
}
