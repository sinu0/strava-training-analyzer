import { Box, Stack, Typography } from '@mui/material';
import { memo, useMemo } from 'react';
import { ResponsiveContainer, ComposedChart, Area, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';

import { powerCurveChartMessages } from '@/components/PowerCurveChart.messages';
import { useChartVisuals, useTokens } from '@/ui';

import type { PowerCurve as PowerCurveType } from '../types/analytics';

export interface PowerCurveComparisonSeries {
  key: string;
  label: string;
  data: PowerCurveType | undefined;
  color: string;
  dashed?: boolean;
}

interface PowerCurveProps {
  data: PowerCurveType | undefined;
  /** Legend name of `data`; defaults to "current range". */
  label?: string;
  comparisonSeries?: PowerCurveComparisonSeries[];
  height?: number;
}

const DURATION_LABELS: Record<number, string> = {
  1: '1s',
  5: '5s',
  10: '10s',
  30: '30s',
  60: '1min',
  120: '2min',
  300: '5min',
  600: '10min',
  1200: '20min',
  1800: '30min',
  3600: '60min',
  5400: '90min',
  7200: '120min',
};

/** Mean-maximal power curve on a log time axis; the current range is the orange accent, comparisons are quiet lines. */
const PowerCurveChart = memo(function PowerCurveChart({
  data,
  label,
  comparisonSeries = [],
  height = 360,
}: PowerCurveProps) {
  const chart = useChartVisuals();
  const tokens = useTokens();
  const t = powerCurveChartMessages.useT();
  const series = useMemo(
    () => [
      { key: 'current', label: label ?? t('currentRange'), data, color: tokens.chart.primary, dashed: false },
      ...comparisonSeries.filter((item) => item.data?.efforts && Object.keys(item.data.efforts).length > 0),
    ],
    [comparisonSeries, data, label, tokens, t],
  );

  const chartData = useMemo(() => {
    const durations = new Set<number>();

    series.forEach((item) => {
      Object.keys(item.data?.efforts ?? {}).forEach((sec) => durations.add(Number(sec)));
    });

    return Array.from(durations)
      .sort((a, b) => a - b)
      .map((seconds) => {
        const row: Record<string, string | number | null> = {
          seconds,
          label: DURATION_LABELS[seconds] ?? `${seconds}s`,
        };

        series.forEach((item) => {
          row[item.key] = item.data?.efforts?.[seconds] != null
            ? Math.round(item.data.efforts[seconds])
            : null;
        });

        return row;
      });
  }, [series]);
  const tickValues = useMemo(
    () => chartData.map((point) => Number(point.seconds)).filter((value) => !Number.isNaN(value)),
    [chartData],
  );

  if (!chartData.length) {
    return <Typography sx={{ color: 'text.secondary', py: 4, textAlign: 'center' }}>{t('noData')}</Typography>;
  }

  const currentValues = chartData
    .map((point) => Number(point.current))
    .filter(Number.isFinite);
  const peakPower = currentValues.length ? Math.max(...currentValues) : null;

  return (
    <Box>
      <Box
        role="img"
        aria-label={`${t('ariaLabel', { count: chartData.length })}${peakPower != null ? t('ariaLabelPeak', { peak: peakPower }) : ''}`}
        sx={{ width: '100%', height }}
      >
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 10, right: 12, left: -6, bottom: 0 }}>
            <defs>
              <linearGradient id="power-curve-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={tokens.chart.primary} stopOpacity={0.22} />
                <stop offset="100%" stopColor={tokens.chart.primary} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid {...chart.grid} />
            <XAxis
              dataKey="seconds"
              scale="log"
              domain={['dataMin', 'dataMax']}
              type="number"
              tickFormatter={(v) => DURATION_LABELS[v] ?? `${v}s`}
              ticks={tickValues}
              minTickGap={8}
              {...chart.axis}
            />
            <YAxis {...chart.axis} width={64} tickFormatter={(value: number) => `${value} W`} />
            <Tooltip
              {...chart.tooltip}
              formatter={(value, name) => {
                const seriesName = String(name ?? '');
                return [`${Number(value ?? 0)} W`, series.find((item) => item.key === seriesName)?.label ?? seriesName];
              }}
              labelFormatter={(value) => {
                const seconds = Number(value ?? 0);
                return DURATION_LABELS[seconds] ?? `${seconds}s`;
              }}
            />
            <Area type="linear" dataKey="current" stroke="none" fill="url(#power-curve-fill)" connectNulls legendType="none" tooltipType="none" />
            {series.map((item) => (
              <Line
                key={item.key}
                type="linear"
                dataKey={item.key}
                stroke={item.color}
                strokeWidth={item.key === 'current' ? 2.5 : 2}
                dot={false}
                activeDot={{ r: 4, strokeWidth: 2, fill: tokens.chart.tooltip, stroke: item.color }}
                strokeDasharray={item.dashed ? '6 4' : undefined}
                connectNulls
                name={item.key}
              />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </Box>
      {series.length > 1 ? (
        <Stack direction="row" spacing={2.5} sx={{ justifyContent: 'center', mt: 1 }}>
          {series.map((item) => (
            <Stack key={item.key} direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
              <Box aria-hidden sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: item.color }} />
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>{item.label}</Typography>
            </Stack>
          ))}
        </Stack>
      ) : null}
    </Box>
  );
});

export default PowerCurveChart;
