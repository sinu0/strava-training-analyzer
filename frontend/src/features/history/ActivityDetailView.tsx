import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import CompareArrowsRoundedIcon from '@mui/icons-material/CompareArrowsRounded';
import DirectionsBikeOutlinedIcon from '@mui/icons-material/DirectionsBikeOutlined';
import EastRoundedIcon from '@mui/icons-material/EastRounded';
import EmojiEventsRoundedIcon from '@mui/icons-material/EmojiEventsRounded';
import FavoriteRoundedIcon from '@mui/icons-material/FavoriteRounded';
import LandscapeOutlinedIcon from '@mui/icons-material/LandscapeOutlined';
import PedalBikeOutlinedIcon from '@mui/icons-material/PedalBikeOutlined';
import ShowChartRoundedIcon from '@mui/icons-material/ShowChartRounded';
import SpeedRoundedIcon from '@mui/icons-material/SpeedRounded';
import SwapHorizRoundedIcon from '@mui/icons-material/SwapHorizRounded';
import TrackChangesRoundedIcon from '@mui/icons-material/TrackChangesRounded';
import TrendingUpRoundedIcon from '@mui/icons-material/TrendingUpRounded';
import { Box, Button, Divider, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';

import {
  DataTable, Delta, EmptyState, EmptyValue, KeyNumbersBand, Metric, PageHeader, Panel, PhoneOnly, ProfileBand, SegmentedTabs, Sparkline,
  StatusList, StatusPill, StatusRow, StreamChart, ZoneBars, type StreamSeries,
} from '@/ui';

import { historyMessages } from './messages';

import type { ActivityDetailModel, CompareRow, DetailDelta, DetailStat } from './activityDetailModel';
import type { ReactNode } from 'react';

export type DetailTab = 'overview' | 'analysis' | 'laps' | 'segments' | 'compare';

export interface ActivityDetailViewProps {
  model: ActivityDetailModel;
  tab: DetailTab;
  onTabChange: (tab: DetailTab) => void;
  /** Route map, sized by the view (fill its box). */
  map: ReactNode;
  /** Shown in place of the charts while there is no `model.stream` (loading, error, no streams). */
  streamFallback?: ReactNode;
  /** RPE panel under the overview. */
  feedback?: ReactNode;
  /** Model-backed panels of the analysis tab (cardiac cost, day form, sensor trust); each hides itself without data. */
  analysis?: ReactNode;
  laps?: ReactNode;
  segments?: ReactNode;
}

const GAP = 2;
const dash = (label: string) => <EmptyValue label={label} />;
const result = (r: DetailDelta | null, empty: ReactNode) => (r ? <Delta tone={r.tone}>{r.label}</Delta> : empty);

/** One small figure panel of the overview: value, max line and the trace of the ride. */
function StatPanel({ title, icon, iconTone, stat, unit, trend, noData }: {
  title: string; icon: ReactNode; iconTone?: 'primary' | 'error'; stat: DetailStat; unit: string; trend: ReactNode; noData: string;
}) {
  return (
    <Panel title={title} icon={icon} iconTone={iconTone} headingComponent="h3">
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
        <Box sx={{ whiteSpace: 'nowrap' }}>
          <Metric variant="stat" size="md" value={stat.value ?? dash(noData)} unit={stat.value ? unit : undefined} label={stat.hint ?? dash(noData)} />
        </Box>
        {stat.trend.length > 1 ? <Box sx={{ flex: 1, minWidth: 48, maxWidth: 96 }}>{trend}</Box> : null}
      </Stack>
    </Panel>
  );
}

/**
 * The ride detail screen (mockup `activity-detail.webp`): header, key numbers band, tabs; the overview is map + streams +
 * summary/zones, four stat panels, the same-route comparison and the top segments. Props only — `ActivityDetailPage` maps the hooks.
 */
export default function ActivityDetailView({
  model, tab, onTabChange, map, streamFallback, feedback, analysis, laps, segments,
}: ActivityDetailViewProps) {
  const t = historyMessages.useT();
  const noData = t('detail.noData');
  const { summary, zones, stats, stream, compare } = model;

  const compareTable = (rows: CompareRow[], links: boolean) => (
    <DataTable ariaLabel={t('detail.compareAriaLabel')} columns={[
      { key: 'date', label: t('detail.columns.date') }, { key: 'time', label: t('detail.columns.time') },
      { key: 'power', label: t('detail.columns.power'), strong: true }, { key: 'np', label: t('detail.columns.np'), hideOnPhone: true },
      { key: 'hr', label: t('detail.columns.hr'), hideOnPhone: true }, { key: 'result', label: t('detail.columns.result'), align: 'right' },
    ]} rows={rows.map((r) => ({
      id: r.id,
      highlight: r.current,
      to: links && !r.current ? r.to : undefined,
      cells: {
        date: (
          <>
            {r.current
              ? <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: 'wrap', alignItems: 'center' }}><span>{r.date}</span><StatusPill size="sm" variant="solid" tone="primary" label={t('detail.now')} /></Stack>
              : r.date}
            <PhoneOnly>{[r.np && `NP ${r.np}`, r.hr].filter(Boolean).join(' · ')}</PhoneOnly>
          </>
        ),
        time: r.time, power: r.power ?? dash(noData), np: r.np ?? dash(noData), hr: r.hr ?? dash(noData),
        result: result(r.result, '—'),
      },
    }))} />
  );

  const series = (keys: Array<'power' | 'hr' | 'altitude' | 'cadence' | 'speed'>): StreamSeries[] => {
    if (!stream) return [];
    const meta = {
      power: { label: t('detail.seriesPower'), unit: 'W', icon: <BoltRoundedIcon /> },
      hr: { label: t('detail.seriesHr'), unit: 'bpm', icon: <FavoriteRoundedIcon /> },
      altitude: { label: t('detail.seriesAltitude'), unit: 'm', icon: <LandscapeOutlinedIcon /> },
      cadence: { label: t('detail.seriesCadence'), unit: 'rpm', icon: <SpeedRoundedIcon /> },
      speed: { label: t('detail.seriesSpeed'), unit: 'km/h', icon: <ShowChartRoundedIcon /> },
    };
    return keys.filter((key) => stream[key].some((v) => v != null)).map((key) => ({ key, ...meta[key], values: stream[key] }));
  };
  const chart = (keys: Parameters<typeof series>[0], height: number) => {
    const items = series(keys);
    return stream && items.length
      ? <StreamChart title={t('detail.sessionTitle')} toggleLabel={t('detail.seriesToggle')} time={stream.time} series={items} height={height} />
      : <Panel title={t('detail.sessionTitle')}>{streamFallback ?? <EmptyState title={t('detail.noStreamsTitle')} description={t('detail.noStreamsDescription')} />}</Panel>;
  };

  const overview = (
    <Stack spacing={GAP}>
      <Box sx={{ display: 'grid', gap: GAP, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) 340px' } }}>
        <Box sx={{ display: 'grid', gap: GAP, alignContent: 'start', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '310px minmax(0, 1fr)' } }}>
          <Panel sx={{ p: 0, overflow: 'hidden' }}><Box sx={{ height: 288 }}>{map}</Box></Panel>
          {chart(['power', 'hr', 'altitude'], 216)}
          <Box sx={{ gridColumn: '1 / -1', display: 'grid', gap: GAP, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', xl: '33fr 25fr 24fr 23fr' } }}>
            <Panel title={t('detail.efficiency')} icon={<TrendingUpRoundedIcon />} iconTone="primary" headingComponent="h3">
              <Stack direction="row" spacing={2.5} divider={<Divider orientation="vertical" flexItem />}>
                {model.efficiency.map((f) => (
                  <Metric key={f.key} variant="stat" size="md" value={f.value ?? dash(noData)} unit={f.value ? f.unit : undefined}
                    label={f.delta ? <Delta tone={f.delta.tone}>{f.delta.label}</Delta> : f.label} />
                ))}
              </Stack>
            </Panel>
            <StatPanel title={t('detail.heart')} icon={<FavoriteRoundedIcon />} iconTone="error" stat={stats.heart} unit={t('detail.bpmAvg')} noData={noData}
              trend={<Sparkline values={stats.heart.trend} tone="error" strokeWidth={1.5} grid={false} markerIndex={null} height={40} ariaLabel={t('detail.heartTrend')} />} />
            <StatPanel title={t('detail.elevation')} icon={<LandscapeOutlinedIcon />} stat={stats.elevation} unit="m" noData={noData}
              trend={<ProfileBand values={stats.elevation.trend} height={40} ariaLabel={t('detail.elevationProfile')} />} />
            <StatPanel title={t('detail.cadenceTitle')} icon={<SpeedRoundedIcon />} stat={stats.cadence} unit={t('detail.rpmAvg')} noData={noData}
              trend={<Sparkline values={stats.cadence.trend} tone="neutral" strokeWidth={1.5} grid={false} markerIndex={null} height={40} ariaLabel={t('detail.cadenceTrend')} />} />
          </Box>
        </Box>
        <Stack spacing={GAP}>
          <Panel title={t('detail.summaryTitle')} icon={<TrackChangesRoundedIcon />} iconTone="primary"
            action={summary.type ? <StatusPill size="sm" variant="outline" tone={summary.type.tone} label={summary.type.label} /> : undefined}>
            <Typography variant="body2" component="div" sx={{ whiteSpace: 'pre-wrap', minHeight: 40 }}>
              {summary.description ?? <EmptyValue label={t('detail.noDescription')} showLabel />}
            </Typography>
            <Divider sx={{ my: 1.5 }} />
            <Stack direction="row" spacing={2} divider={<Divider orientation="vertical" flexItem />} sx={{ justifyContent: 'space-between' }}>
              {summary.figures.map((f) => <Metric key={f.key} label={f.label} value={f.value ?? dash(noData)} />)}
            </Stack>
          </Panel>
          {zones ? (
            <Panel title={zones.kind === 'power' ? t('detail.powerZones') : t('detail.hrZones')} icon={<BoltRoundedIcon />} iconTone="primary">
              <ZoneBars zones={zones.zones} ariaLabel={zones.kind === 'power' ? t('detail.powerZones') : t('detail.hrZones')} />
            </Panel>
          ) : null}
        </Stack>
      </Box>
      {compare || model.segments.rows.length ? (
        <Box sx={{ display: 'grid', gap: GAP, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' } }}>
          {compare ? (
            <Panel title={t('detail.compareTitle')} icon={<SwapHorizRoundedIcon />} iconTone="primary"
              action={<Button variant="text" endIcon={<EastRoundedIcon />} onClick={() => onTabChange('compare')}>{t('detail.allRides', { count: compare.total })}</Button>}>
              {compareTable(compare.rows, false)}
            </Panel>
          ) : null}
          {model.segments.rows.length ? (
            <Panel title={t('detail.segmentsTitle')} icon={<EmojiEventsRoundedIcon />} iconTone="primary"
              action={<Button variant="text" endIcon={<EastRoundedIcon />} onClick={() => onTabChange('segments')}>{t('detail.showAll')}</Button>}>
              <DataTable ariaLabel={t('detail.segmentsTitle')} columns={[
                { key: 'name', label: t('detail.columns.segment') }, { key: 'time', label: t('detail.columns.time'), strong: true },
                { key: 'power', label: t('detail.columns.power'), hideOnPhone: true }, { key: 'result', label: t('detail.columns.result'), align: 'right' },
              ]} rows={model.segments.rows.map((r) => ({
                id: r.id,
                cells: {
                  name: (
                    <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
                      {r.record ? <EmojiEventsRoundedIcon color="warning" fontSize="small" /> : <Box component="span" sx={{ width: 20 }} />}
                      <span>{r.name}{r.power ? <PhoneOnly>{r.power}</PhoneOnly> : null}</span>
                    </Stack>
                  ),
                  time: r.time, power: r.power ?? dash(noData), result: result(r.result, dash(noData)),
                },
              }))} />
            </Panel>
          ) : null}
        </Box>
      ) : null}
      {feedback ? <Box sx={{ display: 'grid', gap: GAP, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' } }}>{feedback}</Box> : null}
    </Stack>
  );

  const altitude = stream?.altitude.filter((v): v is number => v != null) ?? [];
  const range = altitude.length > 1 ? { min: Math.round(Math.min(...altitude)), max: Math.round(Math.max(...altitude)) } : null;
  const analysisTab = (
    <Stack spacing={GAP}>
      {chart(['power', 'hr', 'cadence', 'altitude', 'speed'], 320)}
      {range ? (
        <Panel title={t('detail.elevationProfile')} action={<Typography variant="body2">{t('detail.elevationRange', range)}</Typography>}>
          <ProfileBand values={altitude} height={64} ariaLabel={t('detail.elevationProfileAriaLabel', range)} />
        </Panel>
      ) : null}
      <Box sx={{ display: 'grid', gap: GAP, alignItems: 'start', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' } }}>
        <Panel title={t('detail.metricsTitle')}>
          {model.metrics.length ? (
            <StatusList ariaLabel={t('detail.metricsTitle')}>
              {model.metrics.map((m) => <StatusRow key={m.key} label={m.label} description={m.description}><Typography variant="h4" component="span">{m.value}</Typography></StatusRow>)}
            </StatusList>
          ) : <EmptyValue label={t('detail.noMetrics')} showLabel />}
        </Panel>
        {analysis}
      </Box>
    </Stack>
  );

  const compareTab = compare ? (
    <Panel title={t('detail.compareTitle')} description={t('detail.routeSummary', { count: compare.total, rank: compare.rank })}
      icon={<SwapHorizRoundedIcon />} iconTone="primary"
      action={(
        <>
          {compare.newRecord ? <StatusPill tone="success" label={t('detail.newRecord')} /> : null}
          <StatusPill variant="outline" label={t('detail.similarity', { percent: compare.similarity })} />
          {compare.reverse ? <StatusPill variant="outline" label={t('detail.reverseDirection')} /> : null}
        </>
      )}>
      <Box sx={{ display: 'grid', gap: 3, alignItems: 'center', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(4, auto) minmax(160px, 1fr)' }, my: 2 }}>
        {compare.speed.map((s) => (
          <Metric key={s.key} variant="kpi" tone={s.tone} value={s.value ?? dash(noData)}
            label={{ current: t('detail.speed'), previous: t('detail.vsPreviousRide'), average: t('detail.vsAverage'), record: t('detail.vsRecord') }[s.key]} />
        ))}
        {compare.trend.length > 1 ? <Sparkline values={compare.trend} height={64} grid={false} ariaLabel={t('detail.speedTrend')} /> : null}
      </Box>
      {compareTable(compare.all, true)}
      <Button component={RouterLink} to={`/matched-rides/${compare.groupId}`} variant="text" endIcon={<EastRoundedIcon />} sx={{ mt: 1.5 }}>
        {t('detail.openRouteGroup')}
      </Button>
    </Panel>
  ) : <EmptyState title={t('detail.noCompareTitle')} description={t('detail.noCompareDescription')} />;

  return (
    <Stack spacing={GAP}>
      <PageHeader
        icon={model.virtual ? <PedalBikeOutlinedIcon /> : <DirectionsBikeOutlinedIcon />}
        title={model.title}
        description={model.subtitle}
        actions={compare ? (
          <Button variant="outlined" startIcon={<CompareArrowsRoundedIcon />} onClick={() => onTabChange('compare')}>{t('detail.compareRides')}</Button>
        ) : undefined}
      />
      <KeyNumbersBand ariaLabel={t('detail.keyNumbers')} items={model.keyNumbers.map((k) => ({
        key: k.key, label: k.label, value: k.value ?? dash(noData), tone: k.primary && k.value ? 'primary' : undefined,
      }))} />
      <SegmentedTabs value={tab} onChange={(value) => onTabChange(value as DetailTab)} ariaLabel={t('detail.sectionsAriaLabel')} items={[
        { value: 'overview', label: t('detail.tabOverview') }, { value: 'analysis', label: t('detail.tabAnalysis') },
        { value: 'laps', label: t('detail.tabLaps') }, { value: 'segments', label: t('detail.tabSegments') },
        { value: 'compare', label: t('detail.tabCompare') },
      ]} />
      <Box>
        {tab === 'overview' ? overview : null}
        {tab === 'analysis' ? analysisTab : null}
        {tab === 'laps' ? <Panel>{laps}</Panel> : null}
        {tab === 'segments' ? <Panel>{segments}</Panel> : null}
        {tab === 'compare' ? compareTab : null}
      </Box>
    </Stack>
  );
}
