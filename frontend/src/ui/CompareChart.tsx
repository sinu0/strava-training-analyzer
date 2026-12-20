import { Box, Divider, Stack, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useId, type ReactNode } from 'react';
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { getLocale } from '@/i18n';

import { useChartVisuals } from './ChartFrame';
import Panel from './Panel';
import { toneSwatch, useTokens, type Tone } from './tokens';

export interface CompareChartSeries {
  /** Data key of the series in `data`. */
  key: string;
  label: string;
  /** a — the base period (blue), b — the compared period (accent). */
  period: 'a' | 'b';
  /** main — bold line over a gradient area; thin — quiet line without a fill. */
  weight?: 'main' | 'thin';
}

export interface CompareChartProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  data: Array<Record<string, number | null>>;
  xKey: string;
  /** log — durations (power curve); linear — days. */
  xScale?: 'linear' | 'log';
  xTicks: Array<{ value: number; label: string }>;
  /** Tooltip label of any x; defaults to the nearest tick's label. */
  formatX?: (value: number) => string;
  /** Unit after the y values ("W"). */
  yUnit?: string;
  /** The y axis starts at 0 (power) instead of near the data (load). */
  yFromZero?: boolean;
  series: CompareChartSeries[];
  /** header — line keys in the panel header (load); footer — dots under the chart (power curve). */
  legend?: 'header' | 'footer';
  /** Boxed A | B readout over the chart's top right ("Moc 20 min · 258 W | 273 W · +15 W"). */
  callout?: { label: string; a: string; b: string; unit?: string; change: string; tone?: Tone };
  ariaLabel: string;
  height?: number;
  /** Shown instead of the chart (loading, empty). */
  status?: ReactNode;
  headingComponent?: 'h2' | 'h3';
}

/** Two periods on one chart (Analysis compare: load A vs B, power curve A vs B): period A in blue, period B in the accent. */
export default function CompareChart({
  title, description, icon, data, xKey, xScale = 'linear', xTicks, formatX, yUnit, yFromZero = false, series, legend = 'header',
  callout, ariaLabel, height = 200, status, headingComponent = 'h2',
}: CompareChartProps) {
  const theme = useTheme();
  const tokens = useTokens();
  const visuals = useChartVisuals();
  const id = useId();
  const color = { a: theme.palette.info.main, b: tokens.chart.primary };
  const number = new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 0 });
  const formatY = (value: number) => (yUnit ? `${number.format(value)} ${yUnit}` : number.format(value));
  const xLabel = formatX ?? ((value: number) => xTicks.reduce((best, tick) => (Math.abs(tick.value - value) < Math.abs(best.value - value) ? tick : best), xTicks[0] ?? { value, label: String(value) }).label);
  const main = series.filter((s) => s.weight !== 'thin');

  // the header legend moves under the chart on narrow screens, where the header has no room for it
  const keys = (
    <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: legend === 'header' ? 3 : 4, alignItems: 'center', justifyContent: 'center' }}>
      {series.map((s) => (
        <Stack key={s.key} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Box aria-hidden sx={legend === 'footer'
            ? { width: 12, height: 12, borderRadius: '50%', bgcolor: color[s.period] }
            : { width: 18, height: s.weight === 'thin' ? 1.5 : 5, borderRadius: 3, bgcolor: color[s.period] }} />
          <Typography variant="caption" sx={{ fontWeight: tokens.type.weight.regular }}>{s.label}</Typography>
        </Stack>
      ))}
    </Stack>
  );

  return (
    <Panel title={title} description={description} icon={icon} iconTone="primary" headingComponent={headingComponent}
      action={legend === 'header' && !status ? <Box sx={{ display: { xs: 'none', md: 'block' } }}>{keys}</Box> : undefined}>
      {status ?? (
        <Box sx={{ position: 'relative' }}>
          <Box role="img" aria-label={ariaLabel} sx={{ height, mx: -1 }}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                <defs>
                  {main.map((s) => (
                    <linearGradient key={s.key} id={`${id}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={color[s.period]} stopOpacity={0.3} />
                      <stop offset="100%" stopColor={color[s.period]} stopOpacity={0.03} />
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid {...visuals.grid} vertical={xScale === 'log'} />
                <XAxis dataKey={xKey} type="number" scale={xScale} domain={['dataMin', 'dataMax']} ticks={xTicks.map((tick) => tick.value)}
                  tickFormatter={xLabel} interval="preserveStartEnd" {...visuals.axis} />
                <YAxis width={yUnit ? 64 : 40} domain={yFromZero ? [0, 'auto'] : ['auto', 'auto']} tickFormatter={formatY} {...visuals.axis} />
                {main.map((s) => (
                  <Area key={`${s.key}-fill`} dataKey={s.key} type="monotone" stroke="none" fill={`url(#${id}-${s.key})`} connectNulls
                    isAnimationActive={false} legendType="none" tooltipType="none" />
                ))}
                {series.map((s) => (
                  <Line key={s.key} dataKey={s.key} name={s.label} type="monotone" stroke={color[s.period]} dot={false} connectNulls isAnimationActive={false}
                    strokeWidth={s.weight === 'thin' ? 1 : 3} strokeOpacity={s.weight === 'thin' ? 0.75 : 1}
                    activeDot={{ r: 4, strokeWidth: 2, fill: tokens.chart.tooltip, stroke: color[s.period] }} />
                ))}
                <Tooltip {...visuals.tooltip} labelFormatter={(value) => xLabel(Number(value))}
                  formatter={(value, name) => [formatY(Number(value)), String(name ?? '')]} />
              </ComposedChart>
            </ResponsiveContainer>
          </Box>
          {callout ? (
            <Box sx={{
              position: { md: 'absolute' }, top: -46, right: 0, mt: { xs: 1.5, md: 0 }, px: 2, py: 1.25, minWidth: 186,
              background: tokens.panel.inset, border: `1px solid ${alpha(tokens.action.primary, 0.55)}`, borderRadius: `${tokens.radius.inset}px`,
            }}>
              <Typography variant="body2" sx={{ fontWeight: tokens.type.weight.regular }}>{callout.label}</Typography>
              <Stack direction="row" spacing={2} divider={<Divider orientation="vertical" flexItem />} sx={{ alignItems: 'baseline', mt: 0.5 }}>
                {(['a', 'b'] as const).map((period) => (
                  <Typography key={period} variant="h3" component="p" sx={{ color: toneSwatch(theme, period === 'a' ? 'info' : 'primary').ink, fontWeight: tokens.type.weight.label }}>
                    {callout[period]}{callout.unit ? <Typography variant="unit"> {callout.unit}</Typography> : null}
                  </Typography>
                ))}
              </Stack>
              <Typography variant="body2" sx={{ mt: 0.5, textAlign: 'center', fontWeight: tokens.type.weight.label, color: toneSwatch(theme, callout.tone ?? 'neutral').ink }}>
                {callout.change}
              </Typography>
            </Box>
          ) : null}
        </Box>
      )}
      {status ? null : <Box sx={{ mt: 1, display: legend === 'footer' ? 'block' : { xs: 'block', md: 'none' } }}>{keys}</Box>}
    </Panel>
  );
}
