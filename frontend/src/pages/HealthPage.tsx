import BatteryChargingFullIcon from '@mui/icons-material/BatteryChargingFullOutlined';
import EditNoteIcon from '@mui/icons-material/EditNote';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import FavoriteIcon from '@mui/icons-material/FavoriteBorder';
import HotelIcon from '@mui/icons-material/HotelOutlined';
import MonitorHeartIcon from '@mui/icons-material/MonitorHeartOutlined';
import SelfImprovementIcon from '@mui/icons-material/SelfImprovement';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import TrendingFlatIcon from '@mui/icons-material/TrendingFlat';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import { Alert, Box, Button, CircularProgress, Collapse, Divider, Stack, TextField, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';

import apiClient from '@/api/client';
import PullToRefreshPanel from '@/components/common/PullToRefreshPanel';
import SwipeableContent from '@/components/common/SwipeableContent';
import { useHealthOverview, useHealthTimeline, useRecoveryStatus } from '@/hooks/useHealth';
import { getLocale } from '@/i18n';
import { healthMessages } from '@/pages/HealthPage.messages';
import {
  EmptyState, EmptyValue, Page, ReadinessGauge, SegmentedTabs, SkeletonCard, StatusList, StatusPill, StatusRow,
  Widget, WidgetCell, WidgetGrid, useChartVisuals, useTokens,
} from '@/ui';
import { localDate } from '@/utils/localDate';

function TrendIcon({ direction }: { direction: string }) {
  const sx = { fontSize: 16, color: 'text.secondary' };
  if (direction === 'rosnący') return <TrendingUpIcon sx={sx} />;
  if (direction === 'malejący') return <TrendingDownIcon sx={sx} />;
  return <TrendingFlatIcon sx={sx} />;
}

interface SeriesChartProps {
  title: string;
  data: object[];
  dataKey: string;
  name: string;
  reference?: number | null;
  domain?: [number | string, number | string];
}

/** One 30-day series in the accent colour with a dashed neutral reference line. */
function SeriesChart({ title, data, dataKey, name, reference, domain }: SeriesChartProps) {
  const tokens = useTokens();
  const chart = useChartVisuals();
  const gradientId = `health-${dataKey}`;
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="subtitle2" component="h3" sx={{ color: 'text.secondary', mb: 1 }}>{title}</Typography>
      <Box sx={{ width: '100%', height: 200 }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={tokens.chart.primary} stopOpacity={0.28} />
                <stop offset="95%" stopColor={tokens.chart.primary} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid {...chart.grid} />
            <XAxis dataKey="date" {...chart.axis} />
            <YAxis {...chart.axis} domain={domain} />
            <RechartsTooltip {...chart.tooltip} />
            {reference != null ? <ReferenceLine y={reference} stroke={tokens.chart.tick} strokeDasharray="5 5" /> : null}
            <Area type="monotone" dataKey={dataKey} stroke={tokens.chart.primary} strokeWidth={2.5} fill={`url(#${gradientId})`}
              name={name} connectNulls activeDot={{ r: 5, strokeWidth: 2, fill: tokens.chart.tooltip }} />
          </AreaChart>
        </ResponsiveContainer>
      </Box>
    </Box>
  );
}

function formatDate(dateStr: string): string {
  const date = new Date(`${dateStr}T00:00:00`);
  return date.toLocaleDateString(getLocale(), { day: '2-digit', month: '2-digit' });
}

function formatSleepHours(seconds: number | null): string | null {
  if (seconds == null) {
    return null;
  }

  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${hours}h ${minutes}m`;
}

export default function HealthPage() {
  const t = healthMessages.useT();
  const tokens = useTokens();
  const chart = useChartVisuals();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState(0);
  const [formOpen, setFormOpen] = useState(false);

  const today = new Date();
  const from30 = new Date(today);
  from30.setDate(from30.getDate() - 30);
  const fromStr = localDate(from30);
  const toStr = localDate(today);

  const { data: overview, isLoading: loadingOverview } = useHealthOverview(30);
  const { data: timeline, isLoading: loadingTimeline } = useHealthTimeline(fromStr, toStr);
  const { data: recovery, isLoading: loadingRecovery } = useRecoveryStatus();

  const chartData = useMemo(() => {
    if (!timeline) {
      return [];
    }

    return timeline.map((day) => ({
      date: formatDate(day.date),
      fullDate: day.date,
      hrv: day.hrvRmssd != null ? Math.round(day.hrvRmssd) : null,
      restingHr: day.restingHrBpm,
      sleepScore: day.sleepScore,
      sleepHours: day.sleepDurationSeconds != null ? +(day.sleepDurationSeconds / 3600).toFixed(1) : null,
      bodyBattery: day.bodyBattery,
      stress: day.stressAvg,
      steps: day.steps,
    }));
  }, [timeline]);

  const sleepStageData = useMemo(() => {
    if (!timeline) {
      return [];
    }

    return timeline
      .filter((day) => day.deepSleepSeconds != null)
      .map((day) => ({
        date: formatDate(day.date),
        deep: day.deepSleepSeconds != null ? +(day.deepSleepSeconds / 3600).toFixed(1) : 0,
        light: day.lightSleepSeconds != null ? +(day.lightSleepSeconds / 3600).toFixed(1) : 0,
        rem: day.remSleepSeconds != null ? +(day.remSleepSeconds / 3600).toFixed(1) : 0,
        awake: day.awakeSleepSeconds != null ? +(day.awakeSleepSeconds / 3600).toFixed(1) : 0,
      }));
  }, [timeline]);

  const isLoading = loadingOverview || loadingTimeline || loadingRecovery;
  const selectedTabHasData = tab === 0
    ? chartData.some((day) => day.hrv != null || day.restingHr != null)
    : tab === 1
      ? chartData.some((day) => day.sleepScore != null || day.sleepHours != null) || sleepStageData.length > 0
      : chartData.some((day) => day.bodyBattery != null || day.stress != null);

  const metricRows = overview
    ? [
        { key: 'hrv', icon: <MonitorHeartIcon />, label: 'HRV (RMSSD)', description: t('metrics.hrvSecondary'), trend: overview.hrvTrend.direction,
          value: overview.hrvTrend.current != null ? `${Math.round(overview.hrvTrend.current)} ms` : null },
        { key: 'rhr', icon: <FavoriteIcon />, label: t('metrics.restingHr'), description: t('metrics.restingHrSecondary'), trend: overview.restingHrTrend.direction,
          value: overview.restingHrTrend.current != null ? `${overview.restingHrTrend.current} bpm` : null },
        { key: 'sleepScore', icon: <HotelIcon />, label: t('metrics.sleepScore'), description: t('metrics.sleepScoreSecondary'),
          value: overview.sleepTrend.latestScore != null ? `${overview.sleepTrend.latestScore}` : null },
        { key: 'sleepDuration', icon: <HotelIcon />, label: t('metrics.sleepDuration'), description: t('metrics.sleepDurationSecondary'),
          value: formatSleepHours(overview.sleepTrend.avgDurationSeconds) },
        { key: 'bodyBattery', icon: <BatteryChargingFullIcon />, label: 'Body Battery', description: t('metrics.bodyBatterySecondary'),
          value: overview.latest?.bodyBattery != null ? `${overview.latest.bodyBattery}` : null },
        { key: 'stress', icon: <SelfImprovementIcon />, label: t('metrics.stress'), description: t('metrics.stressSecondary'),
          value: overview.stressTrend.current != null ? `${overview.stressTrend.current}` : null },
      ]
    : [];

  const tabs = [
    { label: t('groups.heart'), value: 0, icon: <FavoriteIcon fontSize="small" /> },
    { label: t('groups.sleep'), value: 1, icon: <HotelIcon fontSize="small" /> },
    { label: t('groups.energy'), value: 2, icon: <BatteryChargingFullIcon fontSize="small" /> },
  ];

  const nextTab = () => setTab((current) => Math.min(current + 1, tabs.length - 1));
  const prevTab = () => setTab((current) => Math.max(current - 1, 0));

  const [hrvVal, setHrvVal] = useState('');
  const [rhrVal, setRhrVal] = useState('');
  const [sleepVal, setSleepVal] = useState('');
  const [bodyBatteryVal, setBodyBatteryVal] = useState('');
  const [stressVal, setStressVal] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleSaveMetrics = async () => {
    setSaving(true);
    setSaveError(null);
    const body: Record<string, number> = {};
    const h = parseFloat(hrvVal); if (!isNaN(h)) body.hrvRmssd = h;
    const r = parseInt(rhrVal); if (!isNaN(r)) body.restingHrBpm = r;
    const s = parseInt(sleepVal); if (!isNaN(s)) body.sleepScore = s;
    const b = parseInt(bodyBatteryVal); if (!isNaN(b)) body.bodyBattery = b;
    const st = parseInt(stressVal); if (!isNaN(st)) body.stressAvg = st;
    if (Object.keys(body).length > 0) {
      try {
        await apiClient.put('/health/metrics', body);
      } catch (error) {
        setSaveError(error instanceof Error ? error.message : t('saveError'));
      }
    }
    setSaving(false);
    queryClient.invalidateQueries({ queryKey: ['healthOverview'] });
    queryClient.invalidateQueries({ queryKey: ['healthTimeline'] });
  };

  if (isLoading) {
    return (
      <Page title={t('title')}>
        <Stack spacing={2.5}>
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 1 }}>
            <CircularProgress />
          </Box>
          <SkeletonCard height={220} />
          <SkeletonCard height={360} />
        </Stack>
      </Page>
    );
  }

  const stageFill = (opacity: number) => alpha(tokens.chart.primary, opacity);
  const fields = [
    { label: t('form.hrv'), value: hrvVal, set: setHrvVal },
    { label: t('form.restingHr'), value: rhrVal, set: setRhrVal },
    { label: t('form.sleep'), value: sleepVal, set: setSleepVal },
    { label: 'Body Battery', value: bodyBatteryVal, set: setBodyBatteryVal },
    { label: t('form.stress'), value: stressVal, set: setStressVal },
  ];

  return (
    <Page title={t('title')} subtitle={recovery?.description ?? t('subtitle')}>
      <PullToRefreshPanel
        onRefresh={async () => {
          await queryClient.refetchQueries();
        }}
      >
        <Stack spacing={{ xs: 4, md: 5 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: { xs: 2, sm: 4 }, alignItems: { xs: 'flex-start', sm: 'center' } }}>
            <Box sx={{ alignSelf: { xs: 'center', sm: 'auto' } }}>
              <ReadinessGauge value={recovery?.score ?? null} label={t('recoveryLevel')} emptyLabel={t('recovery.noScoreTitle')} size={220} />
            </Box>
            <Divider orientation="vertical" flexItem sx={{ display: { xs: 'none', sm: 'block' } }} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="overline" sx={{ color: tokens.action.primaryInk, display: 'block' }}>{t('recovery.title')}</Typography>
              <Typography component="h2" variant="h3" sx={{ ...tokens.type.display, '&::first-letter': { textTransform: 'uppercase' } }}>
                {recovery?.level ?? t('recovery.noLevel')}
              </Typography>
              <Typography variant="body1" sx={{ color: 'text.secondary', mt: 0.75, maxWidth: 620 }}>
                {recovery?.score == null ? t('recovery.noScoreDescription') : t('recovery.subtitle')}
              </Typography>
              {recovery?.alerts.length ? (
                <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1, mt: 2 }}>
                  {recovery.alerts.map((alert) => <StatusPill key={alert} label={alert} tone="warning" variant="outline" size="sm" />)}
                </Stack>
              ) : null}
              <Typography variant="caption" sx={{ color: 'text.secondary', display: { xs: 'block', md: 'none' }, mt: 2 }}>
                {t('recovery.pullHint')}
              </Typography>
            </Box>
          </Stack>

          <WidgetGrid>
            <WidgetCell span={5} tablet={12}>
              <Typography component="h2" variant="h5" sx={{ ...tokens.type.display, mb: 1 }}>{t('metricsListLabel')}</Typography>
              {metricRows.length ? (
                <StatusList ariaLabel={t('metricsListLabel')}>
                  {metricRows.map((row) => (
                    <StatusRow key={row.key} icon={row.icon} label={row.label} description={row.description}>
                      {row.value != null
                        ? <Typography variant="h6" component="span" sx={{ fontVariantNumeric: 'tabular-nums' }}>{row.value}</Typography>
                        : <EmptyValue label={t('noData')} showLabel />}
                      {row.trend && row.value != null ? <Box sx={{ ml: 1, display: 'flex' }}><TrendIcon direction={row.trend} /></Box> : null}
                    </StatusRow>
                  ))}
                </StatusList>
              ) : <EmptyValue label={t('noData')} showLabel />}
            </WidgetCell>

            <WidgetCell span={7} tablet={12}>
              <Widget title={t('chartsTabsLabel')}>
                <SegmentedTabs
                  ariaLabel={t('chartsTabsLabel')}
                  items={tabs.map((item) => ({ ...item, value: String(item.value) }))}
                  value={String(tab)}
                  onChange={(value) => setTab(Number(value))}
                />
                <Box sx={{ mt: 2 }}>
                  {!selectedTabHasData ? (
                    <EmptyState title={t('empty.title')} description={t('empty.description')} />
                  ) : (
                    <SwipeableContent onSwipeLeft={nextTab} onSwipeRight={prevTab}>
                      <Stack spacing={3}>
                        {tab === 0 && (
                          <>
                            <SeriesChart title={t('charts.hrv')} data={chartData} dataKey="hrv" name="HRV (ms)"
                              reference={overview?.hrvTrend.periodAvg != null ? Math.round(overview.hrvTrend.periodAvg) : null} />
                            <SeriesChart title={t('charts.restingHr')} data={chartData} dataKey="restingHr" name="HR (bpm)" domain={['dataMin - 2', 'dataMax + 2']}
                              reference={overview?.restingHrTrend.avg != null ? Math.round(overview.restingHrTrend.avg) : null} />
                          </>
                        )}
                        {tab === 1 && (
                          <>
                            <SeriesChart title={t('charts.sleepScore')} data={chartData} dataKey="sleepScore" name={t('metrics.sleepScore')} domain={[0, 100]} reference={80} />
                            <Box sx={{ minWidth: 0 }}>
                              <Typography variant="subtitle2" component="h3" sx={{ color: 'text.secondary', mb: 1 }}>{t('charts.sleepStages')}</Typography>
                              <Box sx={{ width: '100%', height: 220 }}>
                                <ResponsiveContainer width="100%" height="100%">
                                  <BarChart data={sleepStageData}>
                                    <CartesianGrid {...chart.grid} />
                                    <XAxis dataKey="date" {...chart.axis} />
                                    <YAxis {...chart.axis} unit="h" />
                                    <RechartsTooltip {...chart.tooltip} />
                                    <Legend {...chart.legend} />
                                    <Bar dataKey="deep" stackId="sleep" fill={stageFill(1)} name={t('stages.deep')} />
                                    <Bar dataKey="light" stackId="sleep" fill={stageFill(0.55)} name={t('stages.light')} />
                                    <Bar dataKey="rem" stackId="sleep" fill={stageFill(0.3)} name={t('stages.rem')} />
                                    <Bar dataKey="awake" stackId="sleep" fill={tokens.chart.tick} radius={chart.barRadius} name={t('stages.awake')} />
                                  </BarChart>
                                </ResponsiveContainer>
                              </Box>
                            </Box>
                          </>
                        )}
                        {tab === 2 && (
                          <>
                            <SeriesChart title={t('charts.bodyBattery')} data={chartData} dataKey="bodyBattery" name="Body Battery" domain={[0, 100]} reference={70} />
                            <SeriesChart title={t('charts.stress')} data={chartData} dataKey="stress" name={t('metrics.stress')} domain={[0, 100]} reference={40} />
                          </>
                        )}
                      </Stack>
                    </SwipeableContent>
                  )}
                </Box>
              </Widget>
            </WidgetCell>
          </WidgetGrid>

          <Box>
            <Button
              variant="text"
              startIcon={<EditNoteIcon />}
              endIcon={formOpen ? <ExpandLessIcon /> : <ExpandMoreIcon />}
              aria-expanded={formOpen}
              aria-controls="health-manual-entry"
              onClick={() => setFormOpen((open) => !open)}
            >
              {t('form.title')}
            </Button>
            <Typography variant="body2" sx={{ color: 'text.secondary', ml: 1 }}>{t('form.subtitle')}</Typography>
            <Collapse in={formOpen} id="health-manual-entry">
              <Box sx={{ display: 'grid', gap: 1.5, mt: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' }, maxWidth: 900 }}>
                {fields.map((field) => (
                  <TextField key={field.label} label={field.label} size="small" type="number" value={field.value}
                    onChange={(event) => field.set(event.target.value)} />
                ))}
                <Button variant="outlined" disabled={saving} onClick={handleSaveMetrics}>
                  {saving ? <CircularProgress size={14} /> : t('form.save')}
                </Button>
              </Box>
              {saveError ? <Alert severity="error" sx={{ mt: 1.5 }}>{saveError}</Alert> : null}
            </Collapse>
          </Box>
        </Stack>
      </PullToRefreshPanel>
    </Page>
  );
}
