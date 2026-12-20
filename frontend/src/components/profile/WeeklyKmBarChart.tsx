import { Box, Typography } from '@mui/material';
import { memo, useMemo } from 'react';
import { useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';

import { profileMessages } from '@/features/profile/messages';
import { getLocale } from '@/i18n';
import { SegmentedTabs, useChartVisuals, useTokens } from '@/ui';

import { useWeeklySummaries } from '../../hooks/useAnalytics';

type MetricKey = 'distance' | 'time' | 'elevation';

interface MetricOption {
  key: MetricKey;
  labelKey: 'weekly.distance' | 'weekly.time' | 'weekly.elevation';
  format: (v: number) => string;
  getValue: (s: { totalDistanceM: number; totalTimeSec: number; totalElevationM: number }) => number;
  unit: string;
}

const METRICS: MetricOption[] = [
  {
    key: 'distance',
    labelKey: 'weekly.distance',
    unit: 'km',
    getValue: (s) => Math.round((s.totalDistanceM / 1000) * 10) / 10,
    format: (v) => `${v} km`,
  },
  {
    key: 'time',
    labelKey: 'weekly.time',
    unit: 'h',
    getValue: (s) => Math.round((s.totalTimeSec / 3600) * 10) / 10,
    format: (v) => `${v} h`,
  },
  {
    key: 'elevation',
    labelKey: 'weekly.elevation',
    unit: 'm',
    getValue: (s) => Math.round(s.totalElevationM),
    format: (v) => `${v} m`,
  },
];

const WeeklyKmBarChart = memo(function WeeklyKmBarChart() {
  const chart = useChartVisuals();
  const tokens = useTokens();
  const t = profileMessages.useT();
  const [metric, setMetric] = useState<MetricKey>('distance');
  const { data: summaries = [] } = useWeeklySummaries(12);

  const activeMetric = METRICS.find((m) => m.key === metric)!;

  const chartData = useMemo(() => {
    return [...summaries]
      .reverse()
      .map((s) => ({
        week: new Date(s.weekStart).toLocaleDateString(getLocale(), { day: 'numeric', month: 'short' }),
        value: activeMetric.getValue(s),
        isCurrent:
          new Date(s.weekStart).toISOString().slice(0, 10) ===
          (() => {
            const d = new Date();
            const dow = (d.getDay() + 6) % 7;
            d.setDate(d.getDate() - dow);
            return d.toISOString().slice(0, 10);
          })(),
      }));
  }, [summaries, activeMetric]);

  const maxVal = Math.max(...chartData.map((d) => d.value), 1);
  const yTicks = [...new Set(
    Array.from({ length: 5 }, (_, i) => Math.round((maxVal / 4) * i)),
  )];

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, mb: 2 }}>
        <Typography variant="body2" color="text.secondary">{t('weekly.last12Weeks')}</Typography>
        <SegmentedTabs
          ariaLabel={t('weekly.metricLabel')}
          value={metric}
          onChange={value => setMetric(value as MetricKey)}
          items={METRICS.map(m => ({ value: m.key, label: t(m.labelKey) }))}
        />
      </Box>

      <ResponsiveContainer width="100%" height={180}>
        <BarChart data={chartData} margin={{ top: 4, right: 4, bottom: 0, left: 0 }} barCategoryGap="20%">
          <CartesianGrid {...chart.grid} />
          <XAxis
            dataKey="week"
            {...chart.axis}
            interval={1}
          />
          <YAxis
            ticks={yTicks}
            {...chart.axis}
            width={38}
            tickFormatter={(v) => `${v}`}
          />
          <Tooltip {...chart.tooltip} formatter={(value) => [activeMetric.format(Number(value)), t(activeMetric.labelKey)]} />
          <Bar dataKey="value" isAnimationActive={false} radius={chart.barRadius}>
            {chartData.map((entry) => (
              <Cell
                key={entry.week}
                fill={tokens.chart.primary} fillOpacity={entry.isCurrent ? 1 : 0.72}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </Box>
  );
});

export default WeeklyKmBarChart;
