import { Bar, CartesianGrid, Cell, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { getLocale } from '@/i18n';
import { useChartVisuals, useTokens } from '@/ui';

import { formatSignedPct, toFormClass } from './formFormat';
import { formMessages } from './messages';

import type { DailyForm } from './types';

export default function FormHistoryChart({ days }: { days: DailyForm[] }) {
  const t = formMessages.useT();
  const tokens = useTokens();
  const chart = useChartVisuals();
  const locale = getLocale();
  // Good days carry the accent, off days the fatigue colour, normal days stay quiet.
  const colors = {
    GOOD: tokens.chart.primary,
    BAD: tokens.chart.pmc.ATL,
    NORMAL: tokens.chart.tick,
    UNKNOWN: tokens.chart.grid,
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
        <ReferenceLine y={0} stroke={tokens.chart.grid} />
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
          stroke={tokens.chart.tooltipText} strokeWidth={1.5} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
