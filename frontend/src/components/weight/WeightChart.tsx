import { Box } from '@mui/material';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { weightMessages } from '@/components/weight/messages';
import { getLocale } from '@/i18n';
import type { WeightGoal, WeightRecord } from '@/types/weight';
import { ChartFrame, useChartVisuals, useTokens } from '@/ui';

const WEIGHT_GRADIENT_ID = 'weight-history-gradient';

interface WeightChartProps {
  history: WeightRecord[];
  goal: WeightGoal | null;
}

export default function WeightChart({
  history,
  goal,
}: WeightChartProps) {
  const tokens = useTokens();
  const t = weightMessages.useT();
  const chart = useChartVisuals();
  const line = tokens.chart.primary;
  const chartData = history.map((record) => ({
    date: record.recordedDate,
    weight: Number(record.weightKg),
  }));

  return (
      <ChartFrame
        title={t('chart.title')}
        empty={chartData.length === 0}
        emptyTitle={t('chart.emptyTitle')}
        emptyDescription={t('chart.emptyDescription')}
      >
        <Box sx={{ width: '100%', height: 300 }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id={WEIGHT_GRADIENT_ID} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={line} stopOpacity={0.22} />
                  <stop offset="95%" stopColor={line} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid {...chart.grid} />
              <XAxis
                dataKey="date"
                {...chart.axis}
                tickFormatter={(value) =>
                  new Date(String(value)).toLocaleDateString(getLocale(), {
                    month: 'short',
                    day: 'numeric',
                  })}
              />
              <YAxis
                {...chart.axis}
                domain={['dataMin - 1', 'dataMax + 1']}
                tickFormatter={(value) => `${value} kg`}
              />
              <RechartsTooltip
                {...chart.tooltip}
                formatter={(value) => [`${Number(value ?? 0).toFixed(1)} kg`, t('chart.tooltipLabel')]}
                labelFormatter={(value) => new Date(String(value)).toLocaleDateString(getLocale())}
              />
              {!!goal && (
                <ReferenceLine
                  y={Number(goal.targetWeightKg)}
                  stroke={tokens.chart.tick}
                  strokeDasharray="5 5"
                  label={{
                    value: t('chart.goalLabel', { weight: Number(goal.targetWeightKg).toFixed(1) }),
                    fill: tokens.chart.tick,
                    fontSize: 11,
                    position: 'right',
                  }}
                />
              )}
              <Area
                type="monotone"
                dataKey="weight"
                stroke={line}
                strokeWidth={2.5}
                fill={`url(#${WEIGHT_GRADIENT_ID})`}
                dot={false}
                activeDot={{ r: 5, strokeWidth: 2, fill: tokens.chart.tooltip, stroke: line }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </Box>
      </ChartFrame>
  );
}
