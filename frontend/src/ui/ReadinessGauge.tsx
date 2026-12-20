import { Box, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useId, type ReactNode } from 'react';

import { useTokens } from './tokens';

export interface ReadinessGaugeProps {
  /** 0–100, or null when there is no score yet. */
  value: number | null;
  label: string;
  /** Shown instead of the number when `value` is null ("Brak oceny"). */
  emptyLabel: string;
  /** Usually a `StatusPill` with the verdict ("Dobra"). */
  children?: ReactNode;
  size?: number;
  /** After the number: `%` for readiness; `''` for a 0–100 score that is not a share. */
  unit?: string;
}

const STROKE = 17;

/** 270° readiness arc (sheet 1 "Wskaźnik gotowości"): orange → amber over a slate track, the number in the `hero` face. */
export default function ReadinessGauge({ value, label, emptyLabel, children, size = 186, unit = '%' }: ReadinessGaugeProps) {
  const tokens = useTokens();
  const gradientId = useId();
  const c = size / 2;
  const r = c - STROKE / 2 - 1;
  const at = (deg: number) => `${c + r * Math.cos((deg * Math.PI) / 180)},${c + r * Math.sin((deg * Math.PI) / 180)}`;
  // from bottom-left (135°) clockwise over the top to bottom-right (45°)
  const arc = `M${at(135)} A${r},${r} 0 1 1 ${at(45)}`;
  const shown = value == null ? null : Math.max(0, Math.min(100, value));

  return (
    <Box sx={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor={tokens.gauge.from} />
            <stop offset="45%" stopColor={tokens.gauge.mid} />
            <stop offset="100%" stopColor={tokens.gauge.to} />
          </linearGradient>
        </defs>
        <path d={arc} fill="none" stroke={tokens.gauge.track} strokeWidth={STROKE} strokeLinecap="round" />
        {shown ? (
          <path d={arc} fill="none" stroke={`url(#${gradientId})`} strokeWidth={STROKE} strokeLinecap="round"
            pathLength={100} strokeDasharray={`${shown} 100`} style={{ filter: `drop-shadow(0 0 5px ${alpha(tokens.gauge.mid, 0.25)})` }} />
        ) : null}
      </svg>
      <Box sx={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1 }}>
        <Typography variant="body1">{label}</Typography>
        {shown == null ? (
          <>
            <Box aria-hidden="true" sx={{ width: 28, height: 5, my: 2, borderRadius: '3px', bgcolor: 'text.primary' }} />
            <Typography variant="body1" sx={{ color: 'text.secondary' }}>{emptyLabel}</Typography>
          </>
        ) : (
          <Typography variant="hero" sx={{ fontSize: size * 0.28 }}>{Math.round(shown)}{unit}</Typography>
        )}
        {shown == null ? null : children}
      </Box>
    </Box>
  );
}
