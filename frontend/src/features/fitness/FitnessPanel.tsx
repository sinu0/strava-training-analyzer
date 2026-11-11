import FavoriteBorderOutlinedIcon from '@mui/icons-material/FavoriteBorderOutlined';
import MonitorHeartOutlinedIcon from '@mui/icons-material/MonitorHeartOutlined';
import { Grid, Stack, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import {
  CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Scatter, ComposedChart, Tooltip, XAxis, YAxis,
} from 'recharts';

import { getLocale } from '@/i18n';
import { ChartFrame, EmptyValue, ErrorState, LoadingState, StatusList, StatusPill, StatusRow, Widget, useChartVisuals } from '@/ui';

import ForecastCard from './ForecastCard';
import { fitnessMessages } from './messages';
import TrainingBlocksCard from './TrainingBlocksCard';
import TrainingStateCard from './TrainingStateCard';
import { useHrModelHistory } from './useFitness';

import type { HrModelDay } from './types';

function formatNumber(value: number | null | undefined, digits = 0) {
  return value == null ? '—' : new Intl.NumberFormat(getLocale(), { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(value);
}

function signedPct(value: number | null) {
  if (value == null || !Number.isFinite(value)) return '—';
  return `${new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1, minimumFractionDigits: 1, signDisplay: 'exceptZero' }).format(value)}%`;
}

function LatestValue({ value, unit, emptyLabel }: { value: number | null | undefined; unit: string; emptyLabel: string }) {
  if (value == null) return <EmptyValue label={emptyLabel} />;
  return <Typography variant="h6" component="span">{`${formatNumber(value)} ${unit}`}</Typography>;
}

/** Analysis → Fitness: heart-rate model markers against a fixed reference period. */
export default function FitnessPanel({ from, to }: { from: string; to: string }) {
  const t = fitnessMessages.useT();
  const theme = useTheme();
  const chart = useChartVisuals();
  const history = useHrModelHistory(from, to);
  const locale = getLocale();

  if (history.isLoading) return <LoadingState message={t('panel.loading')} />;
  if (history.isError || !history.data) return <ErrorState message={t('panel.loadError')} onRetry={() => void history.refetch()} />;

  const reference = history.data.reference;
  const days: HrModelDay[] = (history.data.days ?? []).filter(day => day.reliable);
  const points = days.map(day => ({
    time: Date.parse(`${day.date}T12:00:00Z`),
    power: day.powerAt80HrMax ?? null,
    hr: day.hrAt200 ?? null,
    trusted: (day.trustWeight ?? 0) >= 0.99,
  }));
  const latest = days.length > 0 ? days[days.length - 1] : undefined;
  const powerChange = latest?.powerAt80HrMax != null && reference?.powerAt80HrMax
    ? ((latest.powerAt80HrMax - reference.powerAt80HrMax) / reference.powerAt80HrMax) * 100 : null;
  const formatDate = (value: number) => new Date(value).toLocaleDateString(locale, { month: 'short', year: '2-digit' });
  const formatDay = (value?: string) => (value ? new Date(`${value}T12:00:00Z`).toLocaleDateString(locale) : '');

  if (days.length === 0) {
    return (
      <ChartFrame title={t('panel.title')} icon={<MonitorHeartOutlinedIcon />} empty
        emptyTitle={t('panel.emptyTitle')} emptyDescription={t('panel.emptyDescription')} />
    );
  }

  return (
    <Grid container spacing={2}>
      <Grid size={12}><TrainingStateCard /></Grid>
      <Grid size={12}>
        <Widget title={t('panel.latest')} icon={<FavoriteBorderOutlinedIcon />}
          action={history.data.hrMax != null ? <StatusPill size="sm" label={t('panel.hrMax', { value: formatNumber(history.data.hrMax) })} /> : undefined}>
          <StatusList ariaLabel={t('panel.latest')}>
            <StatusRow label={t('panel.title')}
              description={reference ? t('panel.vsReference', { value: signedPct(powerChange) }) : undefined}>
              <LatestValue value={latest?.powerAt80HrMax} unit="W" emptyLabel={t('panel.noValue')} />
            </StatusRow>
            <StatusRow label={t('panel.tau')} description={t('panel.tauHint')}>
              <LatestValue value={latest?.tauSec} unit="s" emptyLabel={t('panel.noValue')} />
            </StatusRow>
            <StatusRow label={t('panel.lt1')}>
              <LatestValue value={latest?.powerLt1} unit="W" emptyLabel={t('panel.noValue')} />
            </StatusRow>
            <StatusRow label={t('panel.lt2')}>
              <LatestValue value={latest?.powerLt2} unit="W" emptyLabel={t('panel.noValue')} />
            </StatusRow>
          </StatusList>
          <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 1.5 }}>
            {reference ? t('panel.reference', { from: formatDay(reference.from), to: formatDay(reference.to) }) : t('panel.noReference')}
          </Typography>
        </Widget>
      </Grid>
      <Grid size={{ xs: 12, lg: 6 }}>
        <ChartFrame title={t('panel.title')} subtitle={t('panel.subtitle')} icon={<MonitorHeartOutlinedIcon />}
          action={<Stack direction="row" spacing={0.75}>
            <StatusPill size="sm" tone="primary" label={t('panel.trusted')} />
            <StatusPill size="sm" label={t('panel.suspect')} />
          </Stack>}>
          <ResponsiveContainer width="100%" height={260}>
            <ComposedChart data={points} margin={{ top: 10, right: 12, left: -6, bottom: 0 }}>
              <CartesianGrid {...chart.grid} />
              <XAxis dataKey="time" type="number" domain={['dataMin', 'dataMax']} tickFormatter={formatDate} {...chart.axis} />
              <YAxis domain={['auto', 'auto']} width={46} tickFormatter={(value: number) => `${value}`} {...chart.axis} />
              {reference?.powerAt80HrMax != null ? (
                <ReferenceLine y={reference.powerAt80HrMax} stroke={theme.palette.text.secondary} strokeDasharray="4 4" />
              ) : null}
              <Tooltip {...chart.tooltip} labelFormatter={value => new Date(Number(value)).toLocaleDateString(locale)}
                formatter={value => [`${formatNumber(Number(value))} W`, t('panel.series.power')]} />
              <Line dataKey="power" type="monotone" connectNulls dot={false} stroke={theme.palette.primary.main} strokeWidth={2} />
              <Scatter dataKey="power" fill={theme.palette.text.disabled}
                data={points.filter(point => !point.trusted)} />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartFrame>
      </Grid>
      <Grid size={{ xs: 12, lg: 6 }}>
        <ChartFrame title={t('panel.hrTitle')} subtitle={t('panel.hrSubtitle')} icon={<FavoriteBorderOutlinedIcon />}>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={points} margin={{ top: 10, right: 12, left: -6, bottom: 0 }}>
              <CartesianGrid {...chart.grid} />
              <XAxis dataKey="time" type="number" domain={['dataMin', 'dataMax']} tickFormatter={formatDate} {...chart.axis} />
              <YAxis domain={['auto', 'auto']} width={46} {...chart.axis} />
              {reference?.hrAt200 != null ? (
                <ReferenceLine y={reference.hrAt200} stroke={theme.palette.text.secondary} strokeDasharray="4 4" />
              ) : null}
              <Tooltip {...chart.tooltip} labelFormatter={value => new Date(Number(value)).toLocaleDateString(locale)}
                formatter={value => [`${formatNumber(Number(value))} bpm`, t('panel.series.hr')]} />
              <Line dataKey="hr" type="monotone" connectNulls dot={false} stroke={theme.palette.error.main} strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </ChartFrame>
      </Grid>
      <Grid size={12}>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('panel.interpretation')}</Typography>
      </Grid>
      <Grid size={{ xs: 12, lg: 5 }}><ForecastCard /></Grid>
      <Grid size={{ xs: 12, lg: 7 }}><TrainingBlocksCard /></Grid>
    </Grid>
  );
}
