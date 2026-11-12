import { Box } from '@mui/material';
import { useId } from 'react';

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

/** Compact workout power profile (sheet 1 "Miniatura profilu mocy"): width = duration, height = intensity, colour = zone. */
export default function PowerProfileThumb({ segments, height = 56, ariaLabel }: PowerProfileThumbProps) {
  const tokens = useTokens();
  const shineId = useId();
  const total = segments.reduce((sum, segment) => sum + segment.durationSec, 0) || 1;
  const top = Math.max(...segments.map(segment => segment.level), 0) || 1;
  let x = 0;
  return (
    <Box role="img" aria-label={ariaLabel} sx={{ width: '100%', height }}>
      <svg viewBox={`0 0 ${total} 100`} width="100%" height={height} preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={shineId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={tokens.media.ink} stopOpacity={0.22} />
            <stop offset="55%" stopColor={tokens.media.ink} stopOpacity={0} />
          </linearGradient>
        </defs>
        {segments.map(segment => {
          const h = Math.max(4, (segment.level / top) * 100);
          const bar = (
            <g key={x}>
              <rect x={x} y={100 - h} width={segment.durationSec} height={h} fill={tokens.chart.zone[segment.zone]} />
              <rect x={x} y={100 - h} width={segment.durationSec} height={h} fill={`url(#${shineId})`} />
            </g>
          );
          x += segment.durationSec;
          return bar;
        })}
      </svg>
    </Box>
  );
}
