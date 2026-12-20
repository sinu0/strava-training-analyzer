import { Box } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useId } from 'react';

import { smoothPath, sparkPoints } from './sparkPath';
import { toneSwatch, useTokens, type Tone } from './tokens';

export interface SparklineProps {
  values: number[];
  color?: string;
  /** Semantic line colour (heart rate → `error`, a quiet trace → `neutral`); `color` wins. */
  tone?: Tone;
  /** Line width in px (3 by default; 1.5 for the thin traces of small stat panels). */
  strokeWidth?: number;
  height?: number;
  /** Index of the highlighted point (e.g. the latest value). Defaults to the last point. */
  markerIndex?: number | null;
  /** Dotted grid backdrop from the reference "Activity" card. */
  grid?: boolean;
  ariaLabel: string;
}

/** Lightweight smooth line with a marker; no chart library, safe for dense layouts. */
export default function Sparkline({ values, color, tone, strokeWidth = 3, height = 96, markerIndex, grid = true, ariaLabel }: SparklineProps) {
  const tokens = useTokens();
  const theme = useTheme();
  const gradientId = useId();
  const stroke = color ?? (tone ? toneSwatch(theme, tone).fill : tokens.chart.primary);
  const width = 300;
  if (values.length < 2) return <Box role="img" aria-label={ariaLabel} sx={{ height }} />;

  const points = sparkPoints(values, width, height);
  const path = smoothPath(points);
  const marker = points[markerIndex === undefined ? points.length - 1 : markerIndex ?? -1];

  return (
    <Box role="img" aria-label={ariaLabel} sx={{ width: '100%', height }}>
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" height={height} preserveAspectRatio="none" aria-hidden>
        <defs>
          <pattern id={`${gradientId}-grid`} width="12" height="12" patternUnits="userSpaceOnUse">
            <circle cx="1.5" cy="1.5" r="1.1" fill={tokens.chart.grid} />
          </pattern>
        </defs>
        {grid ? <rect width={width} height={height} fill={`url(#${gradientId}-grid)`} /> : null}
        <path d={path} fill="none" stroke={stroke} strokeWidth={strokeWidth} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        {marker ? (
          <>
            <line x1={marker.x} x2={marker.x} y1={0} y2={height} stroke={tokens.chart.grid} strokeWidth="1" vectorEffect="non-scaling-stroke" />
            <circle cx={marker.x} cy={marker.y} r="6" fill={stroke} stroke={tokens.surfaceElevated} strokeWidth="3" vectorEffect="non-scaling-stroke" />
          </>
        ) : null}
      </svg>
    </Box>
  );
}
