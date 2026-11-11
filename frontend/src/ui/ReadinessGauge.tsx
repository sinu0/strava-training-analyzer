import { Box, Typography } from '@mui/material';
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
}

const STROKE = 14;

/** 270° readiness arc with the number in display italic; the centre is plain text for screen readers. */
export default function ReadinessGauge({ value, label, emptyLabel, children, size = 220 }: ReadinessGaugeProps) {
  const tokens = useTokens();
  const gradientId = useId();
  const c = size / 2;
  const r = c - STROKE;
  const at = (deg: number) => `${c + r * Math.cos((deg * Math.PI) / 180)},${c + r * Math.sin((deg * Math.PI) / 180)}`;
  // from bottom-left (135°) clockwise over the top to bottom-right (45°)
  const arc = `M${at(135)} A${r},${r} 0 1 1 ${at(45)}`;
  const shown = value == null ? null : Math.max(0, Math.min(100, value));

  return (
    <Box sx={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor={tokens.chart.primary} />
            <stop offset="100%" stopColor={tokens.action.primarySoft} />
          </linearGradient>
        </defs>
        <path d={arc} fill="none" stroke={tokens.trackBg} strokeWidth={STROKE} strokeLinecap="round" />
        {shown ? (
          <path d={arc} fill="none" stroke={`url(#${gradientId})`} strokeWidth={STROKE} strokeLinecap="round"
            pathLength={100} strokeDasharray={`${shown} 100`} />
        ) : null}
      </svg>
      <Box sx={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 0.5 }}>
        <Typography variant="body1" sx={{ fontWeight: tokens.type.weight.label }}>{label}</Typography>
        {shown == null ? (
          <>
            <Typography aria-hidden="true" sx={{ ...tokens.type.display, fontSize: size * 0.2, lineHeight: 1, color: 'text.secondary' }}>–</Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>{emptyLabel}</Typography>
          </>
        ) : (
          <Typography sx={{ ...tokens.type.display, fontSize: size * 0.24, lineHeight: 1 }}>{Math.round(shown)}%</Typography>
        )}
        {shown == null ? null : children}
      </Box>
    </Box>
  );
}
