import { useTheme } from '@mui/material/styles';
import { Bar, CartesianGrid, Cell, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { getLocale } from '@/i18n';
import { useChartVisuals } from '@/ui';

import { formatSignedPct, toFormClass } from './formFormat';
import { formMessages } from './messages';

import type { DailyForm } from './types';

export default function FormHistoryChart({ days }: { days: DailyForm[] }) {
  const t = formMessages.useT();
  const theme = useTheme();
  const chart = useChartVisuals();
  const locale = getLocale();
  const colors = {
    GOOD: theme.palette.success.main,
    BAD: theme.palette.error.main,
    NORMAL: theme.palette.info.main,
    UNKNOWN: theme.palette.text.disabled,
  };
  const data = days
    .filter(day => day.date && day.formIndexPct != null)
    .map(day => ({
      date: day.date as string,
      deviation: day.deviationPct ?? null,
      trend: day.trendPct ?? null,
      formClass: toFormClass(day.formClass),
    }));
  const formatDate = (value: string) => new Date(`${value}T12:00:00Z`).toLocaleDateString(locale, { day: 'numeric', month: 'short' });

  return (
    <ResponsiveContainer width="100%" height={280}>
      <ComposedChart data={data} margin={{ top: 10, right: 12, left: -8, bottom: 0 }}>
        <CartesianGrid {...chart.grid} />
        <XAxis dataKey="date" tickFormatter={formatDate} minTickGap={24} {...chart.axis} />
        <YAxis tickFormatter={(value: number) => `${value}%`} width={48} {...chart.axis} />
        <ReferenceLine y={0} stroke={theme.palette.divider} />
        <Tooltip
          {...chart.tooltip}
          labelFormatter={label => formatDate(String(label))}
          formatter={(value, name) => [formatSignedPct(typeof value === 'number' ? value : null),
            name === 'trend' ? t('panel.trendSeries') : t('panel.deviationSeries')]}
        />
        <Bar dataKey="deviation" name="deviation" radius={chart.barRadius} maxBarSize={14}>
          {data.map(point => <Cell key={point.date} fill={colors[point.formClass]} />)}
        </Bar>
        <Line dataKey="trend" name="trend" type="monotone" dot={false} connectNulls
          stroke={theme.palette.primary.main} strokeWidth={2} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
