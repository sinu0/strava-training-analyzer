import { Box, Stack, Typography } from '@mui/material';
import { memo } from 'react';
import { ResponsiveContainer, ComposedChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine } from 'recharts';

import { pmChartMessages } from '@/components/PMChart.messages';
import { getLocale } from '@/i18n';
import { EmptyValue, LegendStat, useChartVisuals, useTokens } from '@/ui';

import type { PmcData } from '../types/analytics';

interface PMChartProps {
  data: PmcData[];
}

interface TooltipEntry {
  dataKey?: string;
  value?: number | string;
  color?: string;
  payload?: PmcData;
}

function formatDelta(value: number | null): string {
  if (value == null) return '—';
  const rounded = Math.round(value * 10) / 10;
  return rounded >= 0 ? `+${rounded}` : `${rounded}`;
}

function round(value: number) {
  return new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 }).format(value);
}

function PmcTooltipContent({ active, payload, label }: { active?: boolean; payload?: TooltipEntry[]; label?: string }) {
  const tokens = useTokens();
  const t = pmChartMessages.useT();
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  const metrics = [
    { key: 'ctl', label: t('seriesCtl'), color: tokens.chart.pmc.CTL, value: row.ctl, delta: row.ctlDelta },
    { key: 'atl', label: t('seriesAtl'), color: tokens.chart.pmc.ATL, value: row.atl, delta: row.atlDelta },
    { key: 'tsb', label: t('seriesTsb'), color: tokens.chart.pmc.TSB, value: row.tsb, delta: row.tsbDelta },
  ];

  return (
    <Box sx={{ bgcolor: tokens.surfaceElevated, border: `1px solid ${tokens.surfaceBorder}`, boxShadow: tokens.cardShadow, p: 1.5, borderRadius: 2, minWidth: 180 }}>
      <Typography variant="caption" sx={{ color: 'text.secondary', mb: 0.5, display: 'block' }}>
        {label ? new Date(label).toLocaleDateString(getLocale()) : ''}
      </Typography>
      {metrics.map((m) => (
        <Box key={m.key} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, py: 0.25 }}>
          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
            <Box aria-hidden sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: m.color }} />
            <Typography variant="body2">{m.label}</Typography>
          </Stack>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="body2">{m.value == null ? '—' : round(m.value)}</Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary', minWidth: 40, textAlign: 'right' }}>
              {formatDelta(m.delta)}
            </Typography>
          </Box>
        </Box>
      ))}
    </Box>
  );
}

/** PMC chart: the latest CTL / ATL / TSB as a legend that doubles as figures, then the three lines over the range. */
const PMChart = memo(function PMChart({ data }: PMChartProps) {
  const chart = useChartVisuals();
  const tokens = useTokens();
  const t = pmChartMessages.useT();
  if (!data.length) {
    return <Typography sx={{ color: 'text.secondary', py: 4, textAlign: 'center' }}>{t('noData')}</Typography>;
  }

  const latest = data[data.length - 1]!;
  const figure = (value: number | null | undefined) => (value == null ? <EmptyValue label={t('noValue')} /> : round(value));

  return (
    <Box sx={{ width: '100%' }}>
      <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: { xs: 2.5, sm: 5 }, mb: 2 }}>
        <LegendStat label={t('legendCtl')} value={figure(latest.ctl)} color={tokens.chart.pmc.CTL} />
        <LegendStat label={t('legendAtl')} value={figure(latest.atl)} color={tokens.chart.pmc.ATL} />
        <LegendStat label={t('legendTsb')} value={figure(latest.tsb)} color={tokens.chart.pmc.TSB} />
      </Stack>
      <Box
        role="img"
        aria-label={t('ariaLabel', { count: data.length, from: data[0]!.date, to: latest.date, ctl: latest.ctl ?? '—', atl: latest.atl ?? '—', tsb: latest.tsb ?? '—' })}
        sx={{ width: '100%', height: { xs: 260, md: 340 } }}
      >
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
            <CartesianGrid {...chart.grid} />
            <XAxis
              dataKey="date"
              {...chart.axis}
              minTickGap={28}
              tickFormatter={(v) => new Date(v).toLocaleDateString(getLocale(), { month: 'short', day: 'numeric' })}
            />
            <YAxis {...chart.axis} />
            <Tooltip content={<PmcTooltipContent />} cursor={chart.tooltip.cursor} />
            <ReferenceLine y={0} stroke={tokens.chart.tick} strokeDasharray="2 5" />
            <Line type="monotone" dataKey="ctl" stroke={tokens.chart.pmc.CTL} strokeWidth={2.5} dot={false} name={t('seriesCtl')} />
            <Line type="monotone" dataKey="atl" stroke={tokens.chart.pmc.ATL} strokeWidth={1.75} dot={false} name={t('seriesAtl')} />
            <Line type="monotone" dataKey="tsb" stroke={tokens.chart.pmc.TSB} strokeWidth={1.75} strokeDasharray="5 5" dot={false} name={t('seriesTsb')} />
          </ComposedChart>
        </ResponsiveContainer>
      </Box>
      <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 1 }}>{t('description')}</Typography>
    </Box>
  );
});

export default PMChart;
