import { Box, Stack, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useId } from 'react';
import { Area, Bar, CartesianGrid, ComposedChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { getLocale } from '@/i18n';

import { useChartVisuals } from './ChartFrame';
import { useTokens } from './tokens';

export interface TrendChartSeries {
  /** Data key of the series in `data`. */
  key: string;
  label: string;
  /** bars only: the series in the neutral tick colour instead of an accent step (e.g. "awake" in sleep stages). */
  muted?: boolean;
}

export interface TrendChartProps {
  data: Array<Record<string, string | number | null>>;
  /** Data key of the x value (a date or a day label). */
  xKey: string;
  series: TrendChartSeries[];
  /** area — one accent series over a soft fill (a 30-day trend); bars — stacked parts of a whole, accent steps + legend. */
  kind?: 'area' | 'bars';
  /** Dashed neutral line: the period average, a goal, a healthy threshold. */
  reference?: { value: number; label?: string } | null;
  yDomain?: [number | string, number | string];
  /** Unit after the y values and in the tooltip ("kg", "h"). */
  unit?: string;
  /** Axis and tooltip caption of an x value. */
  formatX?: (value: string) => string;
  ariaLabel: string;
  height?: number;
}

const BAR_STEPS = [1, 0.55, 0.3, 0.18];

/** A single trend over days (health series, body weight) or stacked parts per day (sleep stages), accent only. */
export default function TrendChart({
  data, xKey, series, kind = 'area', reference, yDomain, unit, formatX, ariaLabel, height = 200,
}: TrendChartProps) {
  const tokens = useTokens();
  const visuals = useChartVisuals();
  const id = useId();
  const accent = tokens.chart.primary;
  const fill = (s: TrendChartSeries, index: number) => (s.muted ? tokens.chart.tick : alpha(accent, BAR_STEPS[index] ?? BAR_STEPS[BAR_STEPS.length - 1]!));
  const number = (value: unknown) => {
    const n = typeof value === 'number' ? value : Number(value);
    return value !== '' && value != null && Number.isFinite(n) ? n.toLocaleString(getLocale(), { maximumFractionDigits: 1 }) : String(value);
  };
  const withUnit = (value: unknown) => (unit ? `${number(value)} ${unit}` : number(value));
  const label = (value: unknown) => (formatX ? formatX(String(value)) : String(value));

  return (
    <Box sx={{ minWidth: 0 }}>
      <Box role="img" aria-label={ariaLabel} sx={{ height, mx: -1 }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: reference?.label ? 56 : 12, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={accent} stopOpacity={0.28} />
                <stop offset="95%" stopColor={accent} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid {...visuals.grid} />
            <XAxis dataKey={xKey} tickFormatter={label} {...visuals.axis} />
            <YAxis width={44} domain={yDomain} tickFormatter={number} {...visuals.axis} />
            <Tooltip {...visuals.tooltip} labelFormatter={label} formatter={(value, name) => [withUnit(value), String(name ?? '')]} />
            {reference ? (
              <ReferenceLine y={reference.value} stroke={tokens.chart.tick} strokeDasharray="5 5"
                label={reference.label ? { value: reference.label, fill: tokens.chart.tick, fontSize: 11, position: 'right' } : undefined} />
            ) : null}
            {kind === 'bars'
              ? series.map((s, index) => (
                <Bar key={s.key} dataKey={s.key} name={s.label} stackId="stack" fill={fill(s, index)} isAnimationActive={false}
                  radius={index === series.length - 1 ? visuals.barRadius : undefined} />
              ))
              : series.map((s) => (
                <Area key={s.key} dataKey={s.key} name={s.label} type="monotone" stroke={accent} strokeWidth={2.5} fill={`url(#${id}-fill)`}
                  connectNulls dot={false} isAnimationActive={false} activeDot={{ r: 5, strokeWidth: 2, fill: tokens.chart.tooltip, stroke: accent }} />
              ))}
          </ComposedChart>
        </ResponsiveContainer>
      </Box>
      {kind === 'bars' ? (
        <Stack direction="row" useFlexGap sx={{ mt: 1.5, gap: 3, flexWrap: 'wrap', justifyContent: 'center' }}>
          {series.map((s, index) => (
            <Stack key={s.key} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <Box aria-hidden sx={{ width: 12, height: 12, borderRadius: '50%', bgcolor: fill(s, index) }} />
              <Typography variant="body2">{s.label}</Typography>
            </Stack>
          ))}
        </Stack>
      ) : null}
    </Box>
  );
}
