import CompareArrowsOutlinedIcon from '@mui/icons-material/CompareArrowsOutlined';
import DirectionsBikeOutlinedIcon from '@mui/icons-material/DirectionsBikeOutlined';
import InsightsOutlinedIcon from '@mui/icons-material/InsightsOutlined';
import LandscapeOutlinedIcon from '@mui/icons-material/LandscapeOutlined';
import MonitorHeartOutlinedIcon from '@mui/icons-material/MonitorHeartOutlined';
import ShowChartOutlinedIcon from '@mui/icons-material/ShowChartOutlined';
import StraightenOutlinedIcon from '@mui/icons-material/StraightenOutlined';
import TimelineOutlinedIcon from '@mui/icons-material/TimelineOutlined';
import TimerOutlinedIcon from '@mui/icons-material/TimerOutlined';
import { Alert, Box, Checkbox, FormControlLabel, Stack, Typography } from '@mui/material';
import { useSearchParams } from 'react-router-dom';

import PolishDateField from '@/components/common/PolishDateField';
import PMChart from '@/components/PMChart';
import PowerCurveChart from '@/components/PowerCurveChart';
import FitnessPanel from '@/features/fitness/FitnessPanel';
import FormAnalysisPanel from '@/features/form/FormAnalysisPanel';
import {
  ChartFrame, EmptyState, ErrorState, LoadingState, Page, SectionHeader, SegmentedTabs, StatusList, StatusRow, Surface,
} from '@/ui';
import { localDate } from '@/utils/localDate';

import { ChangePill, PeriodLabel } from './ComparisonParts';
import { analysisPageMessages } from './messages';
import { useLoadAnalytics, usePeriodComparison, usePowerAnalytics } from './useV2Analytics';

type AnalysisTab = 'compare' | 'load' | 'power' | 'form' | 'fitness';

function dateOffset(value: string, days: number) {
  const date = new Date(`${value}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function defaultTo() {
  return localDate();
}

function formatSummary(value: number, kind: 'distance' | 'time' | 'elevation') {
  if (kind === 'distance') return `${(value / 1000).toFixed(1)} km`;
  if (kind === 'time') return `${Math.round(value / 3600)} h`;
  return `${Math.round(value)} m`;
}

export default function AnalysisPage() {
  const t = analysisPageMessages.useT();
  const [params, setParams] = useSearchParams();
  const rawTab = params.get('tab');
  const tab: AnalysisTab = rawTab === 'load' || rawTab === 'power' || rawTab === 'form' || rawTab === 'fitness' ? rawTab : 'compare';
  const to = params.get('to') ?? defaultTo();
  const from = params.get('from') ?? dateOffset(to, -83);
  const period2To = dateOffset(from, -1);
  const dayCount = Math.max(1, Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1);
  const period2From = dateOffset(period2To, -(dayCount - 1));

  const comparison = usePeriodComparison({
    period1From: from,
    period1To: to,
    period2From,
    period2To,
  }, tab === 'compare');
  const load = useLoadAnalytics(from, to, tab === 'load');
  const includeUnverified = params.get('powerSources') === 'all';
  const power = usePowerAnalytics(from, to, tab === 'power', includeUnverified);

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (key === 'tab' && value === 'compare') next.delete('tab'); else next.set(key, value);
    setParams(next);
  };

  const renderContent = () => {
    if (tab === 'form') return <FormAnalysisPanel from={from} to={to} />;
    if (tab === 'fitness') return <FitnessPanel from={from} to={to} />;
    const active = tab === 'compare' ? comparison : tab === 'load' ? load : power;
    if (active.isLoading) return <LoadingState message={t('loadingView')} />;
    if (active.isError) return <ErrorState message={t('loadError')} onRetry={() => void active.refetch()} />;

    if (tab === 'compare' && comparison.data) {
      if (comparison.data.availability === 'UNKNOWN') return <EmptyState title={t('noComparablePeriods')} />;
      const { period1: selected, period2: previous } = comparison.data;
      const rows = [
        { key: 'activities', icon: <DirectionsBikeOutlinedIcon />, label: t('metricActivities'), a: previous.activityCount, b: selected.activityCount, format: String },
        { key: 'distance', icon: <StraightenOutlinedIcon />, label: t('metricDistance'), a: previous.totalDistanceM, b: selected.totalDistanceM, format: (v: number) => formatSummary(v, 'distance') },
        { key: 'time', icon: <TimerOutlinedIcon />, label: t('metricTime'), a: previous.totalTimeSec, b: selected.totalTimeSec, format: (v: number) => formatSummary(v, 'time') },
        { key: 'elevation', icon: <LandscapeOutlinedIcon />, label: t('metricElevation'), a: previous.totalElevationM, b: selected.totalElevationM, format: (v: number) => formatSummary(v, 'elevation') },
      ];
      return (
        <Surface>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={{ xs: 1.5, sm: 4 }} sx={{ mb: 3 }}>
            <PeriodLabel label={t('previousPeriod')} from={previous.from} to={previous.to} dotColor="text.secondary" />
            <PeriodLabel label={t('selectedPeriod')} from={selected.from} to={selected.to} dotColor="primary.main" />
          </Stack>
          <SectionHeader title={t('keyDifferences')} />
          <StatusList ariaLabel={t('keyDifferences')}>
            {rows.map(row => (
              <StatusRow key={row.key} icon={row.icon} label={row.label} description={`${row.format(row.a)} → ${row.format(row.b)}`}>
                <ChangePill current={row.b} previous={row.a} noBaseLabel={t('noComparableBase')} />
              </StatusRow>
            ))}
          </StatusList>
        </Surface>
      );
    }

    if (tab === 'load' && load.data) {
      return (
        <ChartFrame title={t('loadChartTitle')} icon={<TimelineOutlinedIcon />}
          empty={load.data.availability === 'UNKNOWN'} emptyTitle={t('noLoadTitle')} emptyDescription={t('noLoadDescription')}>
          {load.data.availability === 'PARTIAL' ? (
            <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
              {t('partialDataAlert', {
                coverage: load.data.coverage == null ? t('coverageUnknown') : `${Math.round(load.data.coverage * 100)}%`,
                temporalDays: load.data.temporalCoverage == null ? t('temporalUnknown') : `${Math.round(load.data.temporalCoverage * 100)}%`,
                asOf: load.data.asOf ?? t('asOfNone'),
              })}
            </Typography>
          ) : null}
          <PMChart data={load.data.points} />
        </ChartFrame>
      );
    }

    if (tab === 'power' && power.data) {
      const sources = t('powerActivitiesSummary', {
        measured: power.data.curve.measuredActivities ?? t('noInfo'),
        estimated: power.data.curve.estimatedActivities ?? t('noInfo'),
        unknown: power.data.curve.unknownSourceActivities ?? t('noInfo'),
      });
      return (
        <ChartFrame title={t('powerChartTitle')} icon={<ShowChartOutlinedIcon />}
          action={<FormControlLabel control={<Checkbox checked={includeUnverified} onChange={(_, checked) => update('powerSources', checked ? 'all' : 'measured')} />} label={t('showUnverifiedSources')} />}>
          {/* Mixed sources stay a warning: the curve must not pass for a verified measurement. */}
          {includeUnverified
            ? <Alert severity="warning" sx={{ mb: 2 }}>{t('powerMixedWarning')} {sources}</Alert>
            : <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>{t('powerVerifiedInfo')} {sources}</Typography>}
          {power.data.availability === 'UNKNOWN'
            ? <EmptyState title={t('noPowerCurveTitle')} description={t('noPowerCurveDescription')} />
            : <PowerCurveChart data={power.data.curve} />}
        </ChartFrame>
      );
    }
    return null;
  };

  return (
    <Page title={t('pageTitle')} subtitle={t('pageSubtitle')} maxWidth={1320}
      actions={
        <Stack direction="row" spacing={1.5}>
          <PolishDateField size="small" label={t('fromLabel')} value={from} onChange={value => update('from', value)} slotProps={{ inputLabel: { shrink: true } }} />
          <PolishDateField size="small" label={t('toLabel')} value={to} onChange={value => update('to', value)} slotProps={{ inputLabel: { shrink: true } }} />
        </Stack>
      }>
      <Box sx={{ mb: 3 }}>
        <SegmentedTabs
          ariaLabel={t('tabsAriaLabel')}
          value={tab}
          onChange={value => update('tab', value)}
          items={[
            { value: 'compare', icon: <CompareArrowsOutlinedIcon />, label: t('tabCompare') },
            { value: 'load', icon: <TimelineOutlinedIcon />, label: t('tabLoad') },
            { value: 'power', icon: <ShowChartOutlinedIcon />, label: t('tabPower') },
            { value: 'form', icon: <InsightsOutlinedIcon />, label: t('tabForm') },
            { value: 'fitness', icon: <MonitorHeartOutlinedIcon />, label: t('tabFitness') },
          ]}
        />
      </Box>
      {renderContent()}
    </Page>
  );
}
