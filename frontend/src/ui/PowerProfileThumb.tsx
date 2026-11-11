import { Box } from '@mui/material';

import type { AppThemeTokens } from '@/theme/theme';

import { useTokens } from './tokens';


export type PowerZone = keyof AppThemeTokens['chart']['zone'];

export interface PowerProfileSegment {
  durationSec: number;
  /** Relative intensity (e.g. fraction of FTP); bar heights are scaled to the highest level. */
  level: number;
  zone: PowerZone;
}

export interface PowerProfileThumbProps {
  segments: PowerProfileSegment[];
  height?: number;
  /** Name the workout ("Tempo 2×20, 75 min"). */
  ariaLabel: string;
}

/** Compact workout power profile: bar width = duration, height = intensity, colour = zone. */
export default function PowerProfileThumb({ segments, height = 56, ariaLabel }: PowerProfileThumbProps) {
  const tokens = useTokens();
  const total = segments.reduce((sum, segment) => sum + segment.durationSec, 0) || 1;
  const top = Math.max(...segments.map(segment => segment.level), 0) || 1;
  let x = 0;
  return (
    <Box role="img" aria-label={ariaLabel} sx={{ width: '100%', height }}>
      <svg viewBox={`0 0 ${total} 100`} width="100%" height={height} preserveAspectRatio="none" aria-hidden="true">
        {segments.map(segment => {
          const h = Math.max(4, (segment.level / top) * 100);
          const rect = <rect key={x} x={x} y={100 - h} width={segment.durationSec} height={h} fill={tokens.chart.zone[segment.zone]} />;
          x += segment.durationSec;
          return rect;
        })}
      </svg>
    </Box>
  );
}
