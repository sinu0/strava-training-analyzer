import BoltOutlinedIcon from '@mui/icons-material/BoltOutlined';
import CompareArrowsOutlinedIcon from '@mui/icons-material/CompareArrowsOutlined';
import EventNoteOutlinedIcon from '@mui/icons-material/EventNoteOutlined';
import FiberManualRecordIcon from '@mui/icons-material/FiberManualRecord';
import InsightsOutlinedIcon from '@mui/icons-material/InsightsOutlined';
import MonitorHeartOutlinedIcon from '@mui/icons-material/MonitorHeartOutlined';
import ShowChartOutlinedIcon from '@mui/icons-material/ShowChartOutlined';
import SwapHorizRoundedIcon from '@mui/icons-material/SwapHorizRounded';
import TimelineOutlinedIcon from '@mui/icons-material/TimelineOutlined';
import { Alert, Box, Button, Checkbox, FormControlLabel, Stack, Typography } from '@mui/material';
import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

import PolishDateField from '@/components/common/PolishDateField';
import PMChart from '@/features/analysis/charts/PMChart';
import PowerCurveChart from '@/features/analysis/charts/PowerCurveChart';
import FitnessPanel from '@/features/fitness/FitnessPanel';
import FormAnalysisPanel from '@/features/form/FormAnalysisPanel';
import { useHistoryActivities } from '@/features/history/useHistory';
import { getLocale } from '@/i18n';
import {
  ChartFrame, EmptyState, EmptyValue, ErrorState, FilterSelect, LoadingState, Metric, Page, RoundAction, SegmentedTabs,
} from '@/ui';
import { dayOf, formatDate } from '@/utils/formatters';
import { localDate } from '@/utils/localDate';

import AnalysisCompareView from './AnalysisCompareView';
import { baseUpdate, buildCompareModel, lastRidesUpdate, partialCoverageValues, powerPeaks, powerSourceValues, rangeLabel, rangeUpdate, readPeriods, swapUpdate, type BasePreset, type RangePreset } from './analysisModel';
import AnalysisView from './AnalysisView';
import { analysisPageMessages } from './messages';
import { useLoadAnalytics, usePeriodComparison, usePowerAnalytics } from './useAnalyticsQueries';

type AnalysisTab = 'compare' | 'load' | 'power' | 'form' | 'fitness';

/** Adapter of the analysis screen: URL params and `/v2/analytics/*` in, `AnalysisView` + `AnalysisCompareView` props out (`buildCompareModel`). */
export default function AnalysisPage() {
  const t = analysisPageMessages.useT();
  const [params, setParams] = useSearchParams();
  const rawTab = params.get('tab');
  const tab: AnalysisTab = rawTab === 'load' || rawTab === 'power' || rawTab === 'form' || rawTab === 'fitness' ? rawTab : 'compare';
  const today = localDate();
  const periods = useMemo(() => readPeriods(params, today), [params, today]);
  const { a, b: { from, to } } = periods;
  const compare = tab === 'compare';
  const locale = getLocale();

  // backend: period1 = the selected range (B), period2 = the base (A)
  const comparison = usePeriodComparison({ period1From: from, period1To: to, period2From: a.from, period2To: a.to }, compare);
  const load = useLoadAnalytics(from, to, compare || tab === 'load');
  const loadA = useLoadAnalytics(a.from, a.to, compare);
  const includeUnverified = params.get('powerSources') === 'all';
  const power = usePowerAnalytics(from, to, tab === 'power', includeUnverified);
  // Compare always uses verified power only; B shares the power tab's cache entry.
  const powerB = usePowerAnalytics(from, to, compare);
  const powerA = usePowerAnalytics(a.from, a.to, compare);

  const latest = useHistoryActivities({ page: 0, size: 1, sportType: 'rides' }, tab === 'power' || tab === 'form' || tab === 'fitness').data?.items[0];
  const lastRide = latest ? dayOf(latest.startedAt) : null;

  const model = useMemo(() => (comparison.data && comparison.data.availability !== 'UNKNOWN' ? buildCompareModel({
    comparison: comparison.data, loadA: loadA.data, loadB: load.data, powerA: powerA.data, powerB: powerB.data, periods, t, locale,
  }) : null), [comparison.data, loadA.data, load.data, powerA.data, powerB.data, periods, t, locale]);

  const update = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) { if (value) next.set(key, value); else next.delete(key); }
    setParams(next);
  };

  const rangeSelect = (
    <FilterSelect label={compare ? t('periodBLabel') : t('rangeLabel')} ariaLabel={compare ? t('periodBLabel') : t('rangeLabel')}
      icon={compare ? <FiberManualRecordIcon color="primary" /> : <EventNoteOutlinedIcon />}
      value={periods.preset} valueLabel={rangeLabel(periods.b, locale)} onChange={(value) => update(rangeUpdate(value as RangePreset, today))}
      options={[
        { value: '28', label: t('presetWeeks28') }, { value: '42', label: t('presetWeeks42') }, { value: '84', label: t('presetWeeks84') },
        { value: 'custom', label: t('presetCustom') },
      ]} />
  );
  const dates = (range: { from: string; to: string }, keys: [string, string]) => (
    <Stack direction="row" spacing={1.5}>
      <PolishDateField size="small" label={t('fromLabel')} value={range.from} onChange={(value) => update({ [keys[0]]: value })} slotProps={{ inputLabel: { shrink: true } }} sx={{ width: 150 }} />
      <PolishDateField size="small" label={t('toLabel')} value={range.to} notBefore={range.from} onChange={(value) => update({ [keys[1]]: value })} slotProps={{ inputLabel: { shrink: true } }} sx={{ width: 150 }} />
    </Stack>
  );
  const periodControls = (
    <Stack spacing={1.5} sx={{ width: { xs: '100%', md: 'auto' } }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={3} useFlexGap sx={{ alignItems: { sm: 'center' }, flexWrap: { sm: 'wrap' } }}>
        {compare ? (
          <>
            <Box sx={{ width: { xs: '100%', sm: 325 } }}>
              <FilterSelect label={t('periodALabel')} ariaLabel={t('periodALabel')} icon={<FiberManualRecordIcon color="info" />}
                value={periods.base} valueLabel={rangeLabel(a, locale)} onChange={(value) => update(baseUpdate(value as BasePreset, periods))}
                options={[{ value: 'previous', label: t('basePrevious') }, { value: 'custom', label: t('baseCustom') }]} />
            </Box>
            <RoundAction variant="outline" shape="circle" size="md" aria-label={t('swapPeriods')} icon={<SwapHorizRoundedIcon />}
              onClick={() => update(swapUpdate(periods))} />
          </>
        ) : null}
        <Box sx={{ width: { xs: '100%', sm: 340 } }}>{rangeSelect}</Box>
      </Stack>
      {compare && periods.base === 'custom' ? dates(a, ['aFrom', 'aTo']) : null}
      {periods.preset === 'custom' ? dates(periods.b, ['from', 'to']) : null}
    </Stack>
  );

  const renderContent = () => {
    if (tab === 'form') return <FormAnalysisPanel from={from} to={to} />;
    if (tab === 'fitness') return <FitnessPanel from={from} to={to} />;
    const active = compare ? comparison : tab === 'load' ? load : power;
    if (active.isLoading) return <LoadingState message={t('loadingView')} />;
    if (active.isError) return <ErrorState message={t('loadError')} onRetry={() => void active.refetch()} />;

    if (compare) {
      if (!comparison.data) return null;
      if (!model) return <EmptyState title={t('noComparablePeriods')} />;
      return <AnalysisCompareView model={model} loading={{ load: load.isLoading || loadA.isLoading, power: powerA.isLoading || powerB.isLoading }} />;
    }

    if (tab === 'load' && load.data) {
      return (
        <ChartFrame title={t('loadChartTitle')} subtitle={t('loadChartSubtitle')} icon={<TimelineOutlinedIcon />}
          empty={load.data.availability === 'UNKNOWN'} emptyTitle={t('noLoadTitle')} emptyDescription={t('noLoadDescription')}>
          {load.data.availability === 'PARTIAL' ? (
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              {t('partialDataAlert', partialCoverageValues(load.data, {
                coverageUnknown: t('coverageUnknown'), temporalUnknown: t('temporalUnknown'), asOfNone: t('asOfNone'),
              }))}
            </Typography>
          ) : null}
          <PMChart data={load.data.points} />
        </ChartFrame>
      );
    }

    if (tab === 'power' && power.data) {
      const sources = t('powerActivitiesSummary', powerSourceValues(power.data.curve, t('noInfo')));
      const peaks = powerPeaks(power.data.curve);
      return (
        <ChartFrame title={t('powerChartTitle')} subtitle={t('powerChartSubtitle')} icon={<ShowChartOutlinedIcon />}
          action={<FormControlLabel control={<Checkbox checked={includeUnverified} onChange={(_, checked) => update({ powerSources: checked ? 'all' : 'measured' })} />} label={t('showUnverifiedSources')} />}>
          {/* Mixed sources stay a warning: the curve must not pass for a verified measurement. */}
          {includeUnverified ? <Alert severity="warning" sx={{ mb: 2 }}>{t('powerMixedWarning')} {sources}</Alert> : null}
          {power.data.availability === 'UNKNOWN'
            ? <EmptyState title={t('noPowerCurveTitle')} description={t('noPowerCurveDescription')} />
            : (
              <>
                <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: { xs: 3, sm: 5 }, mb: 2 }}>
                  {peaks.map(row => (
                    <Metric key={row.seconds} variant="stat" size="lg" label={row.label}
                      value={row.b ?? <EmptyValue label={t('noEffort')} />} unit={row.b != null ? 'W' : undefined} />
                  ))}
                </Stack>
                <PowerCurveChart data={power.data.curve} />
              </>
            )}
          {includeUnverified ? null : (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>{t('powerVerifiedInfo')} {sources}</Typography>
          )}
        </ChartFrame>
      );
    }
    return null;
  };

  return (
    <Page maxWidth={1480}>
      <AnalysisView
        eyebrow={t('eyebrow')}
        title={t('pageTitle')}
        description={t('pageSubtitle')}
        periods={periodControls}
        tabs={(
          <SegmentedTabs
            ariaLabel={t('tabsAriaLabel')}
            value={tab}
            onChange={value => update({ tab: value === 'compare' ? '' : value })}
            items={[
              { value: 'compare', icon: <CompareArrowsOutlinedIcon />, label: t('tabCompare') },
              { value: 'load', icon: <TimelineOutlinedIcon />, label: t('tabLoad') },
              { value: 'power', icon: <BoltOutlinedIcon />, label: t('tabPower') },
              { value: 'form', icon: <InsightsOutlinedIcon />, label: t('tabForm') },
              { value: 'fitness', icon: <MonitorHeartOutlinedIcon />, label: t('tabFitness') },
            ]}
          />
        )}
      >
        {lastRide && lastRide < from && !compare && tab !== 'load' ? (
          <Alert severity="info" sx={{ mb: 2.5 }}>
            {t('noRidesInRange', { date: formatDate(lastRide) })}
            <Button size="small" variant="outlined" onClick={() => update(lastRidesUpdate(lastRide))} sx={{ display: 'flex', mt: 1 }}>{t('showLastRides')}</Button>
          </Alert>
        ) : null}
        {renderContent()}
      </AnalysisView>
    </Page>
  );
}
