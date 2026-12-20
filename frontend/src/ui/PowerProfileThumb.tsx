import { Box, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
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
  /** Level at the top edge; default the highest segment. Set it to keep a fixed scale (the player profile). */
  max?: number;
  /** Labelled levels on a left axis with faint grid lines ("100%"). */
  ticks?: Array<{ level: number; label: string }>;
  /** 0–1 position marker (the player's playhead). */
  progress?: number;
  /** Ridden line over the bars, in the segments' units (seconds from the start, level). */
  trace?: Array<{ sec: number; level: number }>;
  /** Time axis under the bars (Plan detail views): `at` in seconds from the start. */
  timeTicks?: Array<{ at: number; label: string }>;
}

/**
 * Workout power profile (sheet 1 "Miniatura profilu mocy"): width = duration, height = intensity, colour = zone.
 * With `max`, `ticks`, `progress` and `trace` it is the profile of the trainer cockpit (mockup `workout-player`).
 */
export default function PowerProfileThumb({ segments, height = 56, ariaLabel, max, ticks, progress, trace, timeTicks }: PowerProfileThumbProps) {
  const tokens = useTokens();
  const theme = useTheme();
  const shineId = useId();
  const total = segments.reduce((sum, segment) => sum + segment.durationSec, 0) || 1;
  const top = max ?? (Math.max(...segments.map(segment => segment.level), 0) || 1);
  const y = (level: number) => 100 - (Math.min(level, top) / top) * 100;
  let x = 0;
  const axis = Boolean(ticks?.length);
  const bars = (
    <Box role="img" aria-label={ariaLabel} sx={{ width: '100%', height, ...(axis && { display: 'grid', gridTemplateColumns: '44px minmax(0, 1fr)', columnGap: 2.5 }) }}>
      {axis ? (
        <Box aria-hidden sx={{ position: 'relative', height }}>
          {ticks!.map(tick => (
            <Typography key={tick.level} variant="body2" component="span" sx={{
              position: 'absolute', right: 0, top: `${y(tick.level)}%`, transform: 'translateY(-50%)', color: 'text.secondary', lineHeight: 1, whiteSpace: 'nowrap',
            }}>
              {tick.label}
            </Typography>
          ))}
        </Box>
      ) : null}
      <Box sx={{ position: 'relative', height, minWidth: 0 }}>
        <svg viewBox={`0 0 ${total} 100`} width="100%" height={height} preserveAspectRatio="none" aria-hidden="true" style={{ display: 'block' }}>
          <defs>
            <linearGradient id={shineId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={tokens.media.ink} stopOpacity={0.22} />
              <stop offset="55%" stopColor={tokens.media.ink} stopOpacity={0} />
            </linearGradient>
          </defs>
          {ticks?.map(tick => (
            <line key={tick.level} x1={0} x2={total} y1={y(tick.level)} y2={y(tick.level)} stroke={tokens.chart.grid} strokeOpacity={0.6} strokeWidth={1} vectorEffect="non-scaling-stroke" />
          ))}
          {segments.map(segment => {
            const h = Math.max(4, 100 - y(segment.level));
            const bar = (
              <g key={x}>
                <rect x={x} y={100 - h} width={segment.durationSec} height={h} fill={tokens.chart.zone[segment.zone]} />
                <rect x={x} y={100 - h} width={segment.durationSec} height={h} fill={`url(#${shineId})`} />
              </g>
            );
            x += segment.durationSec;
            return bar;
          })}
          {trace && trace.length > 1 ? (
            <polyline points={trace.map(point => `${point.sec},${y(point.level)}`).join(' ')} fill="none" stroke={theme.palette.text.primary}
              strokeOpacity={0.85} strokeWidth={1.6} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          ) : null}
        </svg>
        {progress != null ? (
          <Box data-testid="profile-progress" sx={{
            position: 'absolute', top: -6, bottom: 0, left: `${Math.max(0, Math.min(1, progress)) * 100}%`, width: 2, ml: '-1px', bgcolor: 'text.primary', borderRadius: 1,
          }} />
        ) : null}
      </Box>
    </Box>
  );
  if (!timeTicks?.length) return bars;
  return (
    <Box sx={{ width: '100%' }}>
      {bars}
      <Box aria-hidden sx={{ position: 'relative', height: 20, mt: 1.25 }}>
        {timeTicks.map((tick) => {
          const share = Math.min(1, tick.at / total);
          return (
            <Typography key={tick.at} variant="body2" component="span" sx={{
              position: 'absolute', left: `${share * 100}%`, transform: `translateX(${share === 0 ? 0 : share === 1 ? -100 : -50}%)`,
              color: 'text.secondary', whiteSpace: 'nowrap',
            }}>
              {tick.label}
            </Typography>
          );
        })}
      </Box>
    </Box>
  );
}
