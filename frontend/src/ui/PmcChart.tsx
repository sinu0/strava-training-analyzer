import { Box, Stack, Typography } from '@mui/material';
import { useId, type ReactNode } from 'react';
import { Area, CartesianGrid, ComposedChart, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { getLocale } from '@/i18n';

import { useChartVisuals } from './ChartFrame';
import { useTokens } from './tokens';

type Key = 'ctl' | 'atl' | 'form';

export interface PmcPoint {
  /** X-axis caption of the day ("11 lis"); unique per point. */
  label: string;
  /** `null` = not computed yet (a gap, not a zero). */
  ctl: number | null;
  atl: number | null;
  form: number | null;
}

export interface PmcChartProps {
  points: PmcPoint[];
  /** Legend captions of the three series. */
  legend: { ctl: string; atl: string; form: string };
  /** A dashed accent line at a day (`at` = its label) with a flag ("Start 20.12") and the values on it. */
  marker?: { at: string; label: string } | null;
  /** Latest figure shown next to each legend caption (Analysis: current CTL / ATL / TSB). */
  legendValues?: Partial<Record<Key, ReactNode>>;
  /** X-axis tick text from a point label (default: the label itself); tooltips keep the raw label. */
  formatLabel?: (label: string) => string;
  ariaLabel: string;
  height?: number;
  /** Right end of the legend row. */
  action?: ReactNode;
}

const KEYS: Key[] = ['ctl', 'atl', 'form'];

/** Fitness (CTL), fatigue (ATL) and form (TSB) over days as soft areas (plan mockup "Scenariusz obciążenia"). */
export default function PmcChart({ points, legend, marker, ariaLabel, height = 250, action, legendValues, formatLabel }: PmcChartProps) {
  const tokens = useTokens();
  const visuals = useChartVisuals();
  const id = useId();
  const color: Record<Key, string> = { ctl: tokens.chart.primary, atl: tokens.tone.info.fill, form: tokens.chart.zone.Z6 };
  const markedPoint = marker ? points.find((point) => point.label === marker.at) : undefined;
  return (
    <Box>
      <Box role="img" aria-label={ariaLabel} sx={{ height, mx: -1 }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={points} margin={{ top: marker ? 40 : 8, right: 8, bottom: 0, left: 0 }}>
            <defs>
              {KEYS.map((key) => (
                <linearGradient key={key} id={`${id}-${key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color[key]} stopOpacity={key === 'form' ? 0.3 : 0.18} />
                  <stop offset="100%" stopColor={color[key]} stopOpacity={0.02} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid {...visuals.grid} vertical />
            <XAxis dataKey="label" interval={Math.max(0, Math.round(points.length / 7) - 1)} tickFormatter={formatLabel} {...visuals.axis} />
            <YAxis width={40} tickFormatter={(value: number) => value.toLocaleString(getLocale())} {...visuals.axis} />
            <Tooltip {...visuals.tooltip} labelFormatter={formatLabel ? (label) => formatLabel(String(label)) : undefined} />
            <ReferenceLine y={0} stroke={tokens.surfaceStrongBorder} />
            {KEYS.map((key) => (
              <Area key={key} dataKey={key} name={legend[key]} type="monotone" baseValue={0} stroke={color[key]} strokeWidth={2.5}
                fill={`url(#${id}-${key})`} dot={false} isAnimationActive={false} />
            ))}
            {marker && markedPoint ? (
              <ReferenceLine x={marker.at} stroke={tokens.action.primary} strokeDasharray="4 4"
                label={({ viewBox }: { viewBox?: { x?: number; y?: number } }) => {
                  const x = viewBox?.x ?? 0;
                  const y = (viewBox?.y ?? 0) - 36;
                  return (
                    <g>
                      <rect x={x - 34} y={y} width={68} height={32} rx={6} fill={tokens.action.primary} />
                      <text x={x} y={y + 20} textAnchor="middle" fill={tokens.onAccent} fontSize={12} fontWeight={800}>{marker.label}</text>
                    </g>
                  );
                }} />
            ) : null}
            {markedPoint ? KEYS.map((key) => (
              <ReferenceDot key={key} x={markedPoint.label} y={markedPoint[key] ?? 0} r={4.5} fill={tokens.media.ink} stroke={color[key]} strokeWidth={2.5} />
            )) : null}
          </ComposedChart>
        </ResponsiveContainer>
      </Box>
      <Stack direction="row" useFlexGap sx={{ mt: 2, gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
        {KEYS.map((key) => (
          <Stack key={key} direction="row" spacing={1} sx={{ alignItems: 'center', mr: 3 }}>
            <Box aria-hidden sx={{ width: 12, height: 12, borderRadius: '50%', bgcolor: color[key] }} />
            <Typography variant="body2">{legend[key]}</Typography>
            {legendValues?.[key] != null ? <Typography variant="body2" sx={{ fontWeight: 800 }}>{legendValues[key]}</Typography> : null}
          </Stack>
        ))}
        {action ? <Box sx={{ ml: 'auto' }}>{action}</Box> : null}
      </Stack>
    </Box>
  );
}
