import { Box, Typography, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { useTheme } from '@mui/material/styles';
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

import { profileMessages } from '@/components/profile/messages';
import { getLocale } from '@/i18n';
import { getAppThemeTokens } from '@/theme/theme';
import { STATUS_COLORS } from '@/utils/colors';

import { useWeeklySummaries } from '../../hooks/useAnalytics';
import { getChartVisuals } from '../../utils/chartStyles';
import { alphaColor } from '../../utils/colors';

type MetricKey = 'distance' | 'time' | 'elevation';

interface MetricOption {
  key: MetricKey;
  labelKey: 'weekly.distance' | 'weekly.time' | 'weekly.elevation';
  color: string;
  format: (v: number) => string;
  getValue: (s: { totalDistanceM: number; totalTimeSec: number; totalElevationM: number }) => number;
  unit: string;
}

const METRICS: MetricOption[] = [
  {
    key: 'distance',
    labelKey: 'weekly.distance',
    color: STATUS_COLORS.info,
    unit: 'km',
    getValue: (s) => Math.round((s.totalDistanceM / 1000) * 10) / 10,
    format: (v) => `${v} km`,
  },
  {
    key: 'time',
    labelKey: 'weekly.time',
    color: STATUS_COLORS.accent,
    unit: 'h',
    getValue: (s) => Math.round((s.totalTimeSec / 3600) * 10) / 10,
    format: (v) => `${v} h`,
  },
  {
    key: 'elevation',
    labelKey: 'weekly.elevation',
    color: STATUS_COLORS.success,
    unit: 'm',
    getValue: (s) => Math.round(s.totalElevationM),
    format: (v) => `${v} m`,
  },
];

function CustomTooltip({
  active,
  payload,
  label,
  metric,
}: {
  active?: boolean;
  payload?: Array<{ value: number }>;
  label?: string;
  metric: MetricOption;
}) {
  const theme = useTheme();
  if (!active || !payload?.length) return null;
  return (
    <Box
      sx={{
        bgcolor: 'background.paper',
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 2,
        px: 1.5,
        py: 1,
        boxShadow: getAppThemeTokens(theme).cardShadow,
      }}
    >
      <Typography
        sx={{
          color: "text.secondary",
          fontSize: '0.75rem'
        }}>{label}</Typography>
      <Typography
        sx={{
          color: "text.primary",
          fontSize: '0.85rem',
          fontWeight: 700
        }}>
        {metric.format(payload[0]?.value ?? 0)}
      </Typography>
    </Box>
  );
}

const WeeklyKmBarChart = memo(function WeeklyKmBarChart() {
  const theme = useTheme();
  const chart = getChartVisuals(theme);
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
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
        <Typography sx={{ fontSize: '0.9rem', fontWeight: 800, color: 'text.primary' }}>
          {t('weekly.last12Weeks')}
        </Typography>
        <ToggleButtonGroup
          value={metric}
          exclusive
          onChange={(_, v) => v && setMetric(v)}
          size="small"
          // theme tick ink on trackBg is 4.3:1 in the light theme; primary ink keeps the small labels readable
          sx={{ '& .MuiToggleButton-root': { py: 0.3, px: 1, fontSize: '0.72rem', '&:not(.Mui-selected)': { color: 'text.primary' } } }}
        >
          {METRICS.map((m) => (
            <ToggleButton key={m.key} value={m.key}>
              {t(m.labelKey)}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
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
          <Tooltip content={<CustomTooltip metric={activeMetric} />} cursor={chart.tooltip.cursor} />
          <Bar dataKey="value" isAnimationActive={false} radius={chart.barRadius}>
            {chartData.map((entry) => (
              <Cell
                key={entry.week}
                fill={entry.isCurrent ? activeMetric.color : alphaColor(activeMetric.color, 0.58)}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </Box>
  );
});

export default WeeklyKmBarChart;
