import BoltOutlinedIcon from '@mui/icons-material/BoltOutlined';
import CompareArrowsOutlinedIcon from '@mui/icons-material/CompareArrowsOutlined';
import InsightsOutlinedIcon from '@mui/icons-material/InsightsOutlined';
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined';
import MonitorHeartOutlinedIcon from '@mui/icons-material/MonitorHeartOutlined';
import ShowChartOutlinedIcon from '@mui/icons-material/ShowChartOutlined';
import TimelineOutlinedIcon from '@mui/icons-material/TimelineOutlined';
import { Alert, Box, Checkbox, FormControlLabel, Stack, Typography } from '@mui/material';
import { useSearchParams } from 'react-router-dom';

import PolishDateField from '@/components/common/PolishDateField';
import PMChart from '@/components/PMChart';
import PowerCurveChart from '@/components/PowerCurveChart';
import FitnessPanel from '@/features/fitness/FitnessPanel';
import FormAnalysisPanel from '@/features/form/FormAnalysisPanel';
import { getLocale } from '@/i18n';
import {
  ChartFrame, EmptyState, EmptyValue, ErrorState, LegendStat, LoadingState, Metric, Page, SegmentedTabs, Sparkline,
  StatusList, StatusPill, StatusRow, Widget, WidgetCell, WidgetGrid, useTokens,
} from '@/ui';
import { localDate } from '@/utils/localDate';

import { buildConclusions, ChangePill, formatRange, powerRows, signed } from './ComparisonParts';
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
  const number = (v: number) => new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 0 }).format(v);
  if (kind === 'distance') return `${number(value / 1000)} km`;
  if (kind === 'time') return `${Math.round(value / 3600)} h`;
  return `${number(value)} m`;
}

export default function AnalysisPage() {
  const t = analysisPageMessages.useT();
  const tokens = useTokens();
  const [params, setParams] = useSearchParams();
  const rawTab = params.get('tab');
  const tab: AnalysisTab = rawTab === 'load' || rawTab === 'power' || rawTab === 'form' || rawTab === 'fitness' ? rawTab : 'compare';
  const to = params.get('to') ?? defaultTo();
  const from = params.get('from') ?? dateOffset(to, -83);
  const period2To = dateOffset(from, -1);
  const dayCount = Math.max(1, Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1);
  const period2From = dateOffset(period2To, -(dayCount - 1));
  const compare = tab === 'compare';

  const comparison = usePeriodComparison({
    period1From: from,
    period1To: to,
    period2From,
    period2To,
  }, compare);
  const load = useLoadAnalytics(from, to, compare || tab === 'load');
  const includeUnverified = params.get('powerSources') === 'all';
  const power = usePowerAnalytics(from, to, tab === 'power', includeUnverified);
  // Compare always uses verified power only; B shares the power tab's cache entry.
  const powerB = usePowerAnalytics(from, to, compare);
  const powerA = usePowerAnalytics(period2From, period2To, compare);

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (key === 'tab' && value === 'compare') next.delete('tab'); else next.set(key, value);
    setParams(next);
  };

  const renderCompare = () => {
    if (!comparison.data) return null;
    if (comparison.data.availability === 'UNKNOWN') return <EmptyState title={t('noComparablePeriods')} />;
    const { period1: selected, period2: previous } = comparison.data;
    const rows = [
      { key: 'activities', label: t('metricActivities'), a: previous.activityCount, b: selected.activityCount, format: String },
      { key: 'distance', label: t('metricDistance'), a: previous.totalDistanceM, b: selected.totalDistanceM, format: (v: number) => formatSummary(v, 'distance') },
      { key: 'time', label: t('metricTime'), a: previous.totalTimeSec, b: selected.totalTimeSec, format: (v: number) => formatSummary(v, 'time') },
      { key: 'elevation', label: t('metricElevation'), a: previous.totalElevationM, b: selected.totalElevationM, format: (v: number) => formatSummary(v, 'elevation') },
    ];
    const points = load.data?.availability === 'UNKNOWN' ? [] : (load.data?.points ?? []);
    const ctl = points.map(point => point.ctl).filter((value): value is number => value != null);
    const latest = points[points.length - 1];
    const keyTimes = powerRows(powerA.data?.curve, powerB.data?.curve);
    const curveB = powerB.data?.availability === 'UNKNOWN' ? undefined : powerB.data?.curve;
    const curveA = powerA.data?.availability === 'UNKNOWN' ? undefined : powerA.data?.curve;
    const conclusions = buildConclusions({ load: points, timeA: previous.totalTimeSec, timeB: selected.totalTimeSec, power: keyTimes }, t);
    const one = (value: number) => new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 }).format(value);
    const figure = (value: number | null | undefined) => (value == null ? <EmptyValue label={t('noEffort')} /> : one(value));

    return (
      <WidgetGrid>
        <WidgetCell span={8} tablet={12}>
          <ChartFrame title={t('compareLoadTitle')} subtitle={t('compareLoadSubtitle')} icon={<LayersOutlinedIcon />}
            loading={load.isLoading} loadingMessage={t('loadingView')}
            empty={!load.isLoading && ctl.length < 2} emptyTitle={t('noLoadTitle')} emptyDescription={t('noLoadDescription')}
            legend={latest?.ctl != null ? <StatusPill size="sm" tone="info" label={`CTL ${one(latest.ctl)}`} /> : undefined}>
            <Sparkline values={ctl} color={tokens.chart.pmc.CTL} height={200} grid
              ariaLabel={t('compareLoadAria', { from: Math.round(ctl[0] ?? 0), to: Math.round(ctl[ctl.length - 1] ?? 0) })} />
            <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: { xs: 2.5, sm: 4 }, mt: 2 }}>
              <LegendStat label="CTL" value={figure(latest?.ctl)} color={tokens.chart.pmc.CTL} />
              <LegendStat label="ATL" value={figure(latest?.atl)} color={tokens.chart.pmc.ATL} />
              <LegendStat label="TSB" value={figure(latest?.tsb)} color={tokens.chart.pmc.TSB} />
            </Stack>
          </ChartFrame>
        </WidgetCell>
        <WidgetCell span={4} tablet={12}>
          <Widget title={t('keyDifferences')} subtitle={t('keyDifferencesSubtitle')} icon={<CompareArrowsOutlinedIcon />}>
            <StatusList ariaLabel={t('keyDifferences')}>
              {rows.map(row => (
                <StatusRow key={row.key} label={row.label} description={`${row.format(row.a)} → ${row.format(row.b)}`}>
                  <ChangePill current={row.b} previous={row.a} noBaseLabel={t('noComparableBase')} />
                </StatusRow>
              ))}
            </StatusList>
          </Widget>
        </WidgetCell>
        <WidgetCell span={7} tablet={12}>
          <ChartFrame title={t('comparePowerTitle')} subtitle={t('comparePowerSubtitle')} icon={<BoltOutlinedIcon />}
            loading={powerB.isLoading} loadingMessage={t('loadingView')}
            empty={!powerB.isLoading && !curveB} emptyTitle={t('noPowerCurveTitle')} emptyDescription={t('noPowerCurveDescription')}>
            <PowerCurveChart data={curveB} label={t('periodBLegend')} height={330}
              comparisonSeries={[{ key: 'previous', label: t('periodALegend'), data: curveA, color: tokens.chart.pmc.CTL }]} />
          </ChartFrame>
        </WidgetCell>
        <WidgetCell span={5} tablet={12}>
          <Widget title={t('keyTimesTitle')} subtitle={t('keyTimesSubtitle')} icon={<BoltOutlinedIcon />}>
            <StatusList ariaLabel={t('keyTimesTitle')}>
              {keyTimes.map(row => (
                <StatusRow key={row.seconds} label={row.label}
                  description={row.a != null && row.b != null ? `${row.a} W → ${row.b} W`
                    : row.a == null ? t('noEffortA') : t('noEffortB')}>
                  {row.a != null && row.b != null
                    ? <StatusPill size="sm" variant="outline" tone={row.b > row.a ? 'success' : 'neutral'} label={signed(row.b - row.a, ' W')} />
                    : <EmptyValue label={t('noEffort')} />}
                </StatusRow>
              ))}
            </StatusList>
          </Widget>
        </WidgetCell>
        {conclusions.length > 0 ? (
          <WidgetCell span={12}>
            <Widget title={t('conclusionsTitle')} icon={<InsightsOutlinedIcon />}>
              <StatusList ariaLabel={t('conclusionsTitle')}>
                {conclusions.map(item => <StatusRow key={item.key} label={item.label} description={item.description} />)}
              </StatusList>
            </Widget>
          </WidgetCell>
        ) : null}
      </WidgetGrid>
    );
  };

  const renderContent = () => {
    if (tab === 'form') return <FormAnalysisPanel from={from} to={to} />;
    if (tab === 'fitness') return <FitnessPanel from={from} to={to} />;
    const active = compare ? comparison : tab === 'load' ? load : power;
    if (active.isLoading) return <LoadingState message={t('loadingView')} />;
    if (active.isError) return <ErrorState message={t('loadError')} onRetry={() => void active.refetch()} />;

    if (compare) return renderCompare();

    if (tab === 'load' && load.data) {
      return (
        <ChartFrame title={t('loadChartTitle')} subtitle={t('loadChartSubtitle')} icon={<TimelineOutlinedIcon />}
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
      const peaks = powerRows(undefined, power.data.curve).slice(0, 4);
      return (
        <ChartFrame title={t('powerChartTitle')} subtitle={t('powerChartSubtitle')} icon={<ShowChartOutlinedIcon />}
          action={<FormControlLabel control={<Checkbox checked={includeUnverified} onChange={(_, checked) => update('powerSources', checked ? 'all' : 'measured')} />} label={t('showUnverifiedSources')} />}>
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
            <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 1.5 }}>{t('powerVerifiedInfo')} {sources}</Typography>
          )}
        </ChartFrame>
      );
    }
    return null;
  };

  const rangeA = formatRange(period2From, period2To);
  const rangeB = formatRange(from, to);

  return (
    <Page eyebrow={t('eyebrow')} title={t('pageTitle')} subtitle={t('pageSubtitle')} maxWidth={1320}
      meta={compare ? (
        <>
          <StatusPill variant="outline" dot color={tokens.chart.pmc.CTL} label={t('periodA', { range: rangeA })} title={t('periodATitle', { range: rangeA })} />
          <StatusPill variant="outline" dot color={tokens.chart.primary} label={t('periodB', { range: rangeB })} title={t('periodBTitle', { range: rangeB })} />
        </>
      ) : undefined}
      actions={
        <Stack direction="row" spacing={1.5}>
          <PolishDateField size="small" label={t('fromLabel')} value={from} onChange={value => update('from', value)} slotProps={{ inputLabel: { shrink: true } }} sx={{ width: 150 }} />
          <PolishDateField size="small" label={t('toLabel')} value={to} onChange={value => update('to', value)} slotProps={{ inputLabel: { shrink: true } }} sx={{ width: 150 }} />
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
            { value: 'power', icon: <BoltOutlinedIcon />, label: t('tabPower') },
            { value: 'form', icon: <InsightsOutlinedIcon />, label: t('tabForm') },
            { value: 'fitness', icon: <MonitorHeartOutlinedIcon />, label: t('tabFitness') },
          ]}
        />
      </Box>
      {renderContent()}
    </Page>
  );
}
