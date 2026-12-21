import { Typography } from '@mui/material';
import { memo } from 'react';

import { pmChartMessages } from '@/features/analysis/charts/PMChart.messages';
import { getLocale } from '@/i18n';
import type { PmcData } from '@/types/analytics';
import { EmptyValue, PmcChart } from '@/ui';
import { formatDay } from '@/utils/formatters';

interface PMChartProps {
  data: PmcData[];
}

const number = (value: number) => new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 }).format(value);
const shortDate = (iso: string) => formatDay(iso, { month: 'short', day: 'numeric' });

/** Analysis load chart: the shared `@/ui` PmcChart (areas) fed with the range, latest CTL / ATL / TSB beside the legend. */
const PMChart = memo(function PMChart({ data }: PMChartProps) {
  const t = pmChartMessages.useT();
  if (!data.length) {
    return <Typography color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>{t('noData')}</Typography>;
  }
  const latest = data[data.length - 1]!;
  const figure = (value: number | null | undefined) => (value == null ? <EmptyValue label={t('noValue')} /> : number(value));
  return (
    <>
      <PmcChart
        points={data.map((row) => ({ label: row.date, ctl: row.ctl, atl: row.atl, form: row.tsb }))}
        legend={{ ctl: t('legendCtl'), atl: t('legendAtl'), form: t('legendTsb') }}
        legendValues={{ ctl: figure(latest.ctl), atl: figure(latest.atl), form: figure(latest.tsb) }}
        formatLabel={shortDate}
        height={300}
        ariaLabel={t('ariaLabel', { count: data.length, from: data[0]!.date, to: latest.date, ctl: latest.ctl ?? '—', atl: latest.atl ?? '—', tsb: latest.tsb ?? '—' })}
      />
      <Typography color="text.secondary" variant="caption" sx={{ display: 'block', mt: 1 }}>{t('description')}</Typography>
    </>
  );
});

export default PMChart;
