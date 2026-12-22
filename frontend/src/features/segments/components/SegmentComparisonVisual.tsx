import { Box, Stack, Typography } from '@mui/material';
import { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { segmentComponentsMessages } from '@/features/segments/components/messages';
import SegmentRouteMap from '@/features/segments/components/SegmentRouteMap';
import { getLocale } from '@/i18n';
import type { SegmentComparison } from '@/types/segments';
import { LegendStat, SegmentedTabs, useChartVisuals, useTokens } from '@/ui';
import { formatDay, formatDuration } from '@/utils/formatters';


interface SegmentComparisonVisualProps { comparison: SegmentComparison }

const metricUnits = {
  powerW: 'W',
  heartrate: 'bpm',
  speedMs: 'm/s',
  cadence: 'rpm',
  altitudeM: 'm',
} as const;
type Metric = keyof typeof metricUnits;

export default function SegmentComparisonVisual({ comparison }: SegmentComparisonVisualProps) {
  const t = segmentComponentsMessages.useT();
  const tokens = useTokens();
  const visuals = useChartVisuals();
  // Reference effort in the accent, the others in quiet ink (the third one dashed) — orange stays the only accent.
  const lineStyle = (index: number) => ({
    stroke: index === 0 ? tokens.chart.primary : tokens.chart.tick,
    strokeDasharray: index === 2 ? '5 4' : undefined,
  });
  const metricLabels: Record<Metric, string> = {
    powerW: t('comparison.metrics.powerW'),
    heartrate: t('comparison.metrics.heartrate'),
    speedMs: t('comparison.metrics.speedMs'),
    cadence: t('comparison.metrics.cadence'),
    altitudeM: t('comparison.metrics.altitudeM'),
  };
  const [metric, setMetric] = useState<Metric>('powerW');
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const pointCount = Math.max(0, ...comparison.series.map(series => series.points.length));
  const chart = useMemo(() => Array.from({ length: pointCount }, (_, index) => {
    const row: Record<string, number | null> = { distanceM: comparison.series[0]?.points[index]?.distanceM ?? 0 };
    comparison.series.forEach(series => {
      const point = series.points[index];
      row[`${series.effortId}:delta`] = point?.timeDeltaSec ?? null;
      row[`${series.effortId}:metric`] = point?.[metric] ?? null;
      row[`${series.effortId}:altitude`] = point?.altitudeM ?? null;
    });
    return row;
  }), [comparison, metric, pointCount]);
  const seriesLabel = (startedAt: string) => formatDay(startedAt);
  const routes = comparison.series.map((series, index) => ({
    id: series.effortId,
    label: `${seriesLabel(series.startedAt)} · ${formatDuration(series.elapsedTimeSec, 'clock')}`,
    color: lineStyle(index).stroke,
    positions: series.points.flatMap(point => point.latitude != null && point.longitude != null
      ? [[point.latitude, point.longitude] as [number, number]] : []),
  }));
  const hasGeometry = routes.some(route => route.positions.length > 1);
  const markers = hoverIndex == null ? [] : comparison.series.flatMap((series, index) => {
    const point = series.points[hoverIndex];
    return point?.latitude != null && point.longitude != null
      ? [{ id: series.effortId, position: [point.latitude, point.longitude] as [number, number], color: lineStyle(index).stroke }]
      : [];
  });
  const onMove = (state: { activeTooltipIndex?: unknown }) => {
    const index = Number(state.activeTooltipIndex);
    setHoverIndex(Number.isFinite(index) ? index : null);
  };
  const oneDecimal = (value: unknown) => Number(value).toLocaleString(getLocale(), { maximumFractionDigits: 1 });
  const distanceTick = (value: unknown) => `${Math.round(Number(value))} m`;
  const chartFor = (title: string, ariaLabel: string, key: string, unit: string, height: number, domain?: [string, string]) => (
    <Box>
      <Typography variant="subtitle2" component="h3" sx={{ mb: 1 }}>{title}</Typography>
      <Box role="img" sx={{ height }} aria-label={ariaLabel}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chart} onMouseMove={onMove} onMouseLeave={() => setHoverIndex(null)} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid {...visuals.grid} />
            <XAxis {...visuals.axis} dataKey="distanceM" tickFormatter={distanceTick} minTickGap={32} />
            <YAxis {...visuals.axis} width={52} unit={` ${unit}`} domain={domain} tickFormatter={oneDecimal} />
            <Tooltip {...visuals.tooltip} labelFormatter={distanceTick} formatter={oneDecimal} />
            {comparison.series.map((series, index) => (
              <Line key={series.effortId} type="monotone" dataKey={`${series.effortId}:${key}`} name={seriesLabel(series.startedAt)}
                {...lineStyle(index)} strokeWidth={index === 0 ? 2.5 : 1.75} dot={false} connectNulls />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </Box>
    </Box>
  );
  return (
    <Stack spacing={3}>
      <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 3 }}>
        {comparison.series.map((series, index) => (
          <LegendStat key={series.effortId} label={seriesLabel(series.startedAt)} value={formatDuration(series.elapsedTimeSec, 'clock')} color={lineStyle(index).stroke} />
        ))}
      </Stack>
      {hasGeometry ? <SegmentRouteMap routes={routes} markers={markers} height={300} ariaLabel={t('comparison.mapAriaLabel')} /> : null}
      {chartFor(t('comparison.elevationTitle'), t('comparison.elevationChartAriaLabel'), 'altitude', 'm', 180, ['dataMin - 5', 'dataMax + 5'])}
      {chartFor(t('comparison.timeDeltaTitle'), t('comparison.timeDeltaChartAriaLabel'), 'delta', 's', 180)}
      <Box>
        <SegmentedTabs value={metric} onChange={value => setMetric(value as Metric)} ariaLabel={t('comparison.metricSelectLabel')}
          items={(Object.keys(metricUnits) as Metric[]).map(value => ({ value, label: metricLabels[value] }))} />
        <Box sx={{ mt: 2 }}>
          {chartFor(metricLabels[metric], t('comparison.metricChartAriaLabel', { label: metricLabels[metric] }), 'metric', metricUnits[metric], 220)}
        </Box>
      </Box>
    </Stack>
  );
}
