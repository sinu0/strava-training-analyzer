import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import ShowChartIcon from '@mui/icons-material/ShowChart';
import { Box, Button, Divider, Stack, Typography } from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { useMatchedRideGroup } from '@/hooks/useMatchedRides';
import { getLocale } from '@/i18n';
import {
  ChartFrame, EmptyValue, ErrorState, LegendStat, LoadingState, Metric, Page, SectionHeader, StatusList, StatusPill,
  StatusRow, useChartVisuals, useTokens,
} from '@/ui';

import { speedChartDomain } from './chartScale';
import { matchedRidesPageMessages } from './messages';

function duration(seconds?: number | null) { if (seconds == null) return '—'; const h = Math.floor(seconds / 3600); const m = Math.floor((seconds % 3600) / 60); return `${h}:${String(m).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`; }
function speed(value: number) { return value.toLocaleString(getLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
function signed(value?: number | null) { return value == null ? '—' : `${value >= 0 ? '+' : '−'}${speed(Math.abs(value))} km/h`; }

export default function MatchedRidesPage() {
  const { routeGroupId } = useParams<{ routeGroupId: string }>();
  const navigate = useNavigate();
  const tokens = useTokens();
  const visuals = useChartVisuals();
  const t = matchedRidesPageMessages.useT();
  const query = useMatchedRideGroup(routeGroupId);
  if (query.isLoading) return <LoadingState message={t('loading')} />;
  if (query.isError || !query.data) return <ErrorState title={t('notFoundTitle')} message={t('notFoundMessage')} />;
  const data = query.data;
  const current = data.rides[data.rides.length - 1];
  const previous = data.rides[data.rides.length - 2];
  const priorBest = data.rides.slice(0, -1).reduce<number | null>((best, ride) => ride.averageSpeedKmh == null ? best : Math.max(best ?? ride.averageSpeedKmh, ride.averageSpeedKmh), null);
  const isRecord = current?.averageSpeedKmh != null && (priorBest == null || current.averageSpeedKmh > priorBest);
  const versusPrevious = current?.averageSpeedKmh != null && previous?.averageSpeedKmh != null ? current.averageSpeedKmh - previous.averageSpeedKmh : null;
  const versusAverage = current?.averageSpeedKmh != null && data.averageSpeedKmh != null ? current.averageSpeedKmh - data.averageSpeedKmh : null;
  const versusRecord = current?.averageSpeedKmh != null && data.bestSpeedKmh != null ? current.averageSpeedKmh - data.bestSpeedKmh : null;
  const chartDomain = speedChartDomain(data.rides.map(ride => ride.averageSpeedKmh));
  const kmh = (value?: number | null) => (value != null ? speed(value) : <EmptyValue label={t('noValue')} />);
  const deltaPill = (label: string, value: number | null) => (
    <StatusPill key={label} size="sm" variant="outline" tone={value != null && value > 0 ? 'success' : 'neutral'} label={label} />
  );
  return (
    <Page title={t('pageTitle')} subtitle={t('pageSubtitle', { count: data.rideCount, version: data.algorithmVersion })} maxWidth={1200}
      actions={<Button startIcon={<ArrowBackRoundedIcon />} onClick={() => navigate(-1)}>{t('back')}</Button>}>
      <Stack direction={{ xs: 'column', md: 'row' }} useFlexGap divider={<Divider orientation="vertical" flexItem />}
        sx={{ gap: { xs: 2.5, md: 4 }, alignItems: { md: 'center' }, mb: 4 }}>
        {current ? (
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="overline" sx={{ color: tokens.action.primaryInk, display: 'block' }}>{t('latestRide')}</Typography>
            <Typography component="h2" variant="h3" sx={tokens.type.display}>{current.activityName}</Typography>
            {isRecord && priorBest != null
              ? <Typography variant="body1" sx={{ color: 'text.secondary', mt: 0.5 }}>{t('newRecord', { change: signed(current.averageSpeedKmh! - priorBest) })}</Typography>
              : (
                <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1, mt: 1 }}>
                  {deltaPill(t('vsPrevious', { change: signed(versusPrevious) }), versusPrevious)}
                  {deltaPill(t('vsAverage', { change: signed(versusAverage) }), versusAverage)}
                  {deltaPill(t('vsRecord', { change: signed(versusRecord) }), versusRecord)}
                </Stack>
              )}
          </Box>
        ) : null}
        <Stack direction="row" useFlexGap sx={{ gap: { xs: 3, md: 4 }, flexWrap: 'wrap' }}>
          <Metric variant="stat" size="lg" label={t('metricBest')} value={kmh(data.bestSpeedKmh)} unit={data.bestSpeedKmh != null ? 'km/h' : undefined} tone="primary" />
          <Metric variant="stat" size="lg" label={t('metricAverage')} value={kmh(data.averageSpeedKmh)} unit={data.averageSpeedKmh != null ? 'km/h' : undefined} />
          <Metric variant="stat" size="lg" label={t('metricSlowest')} value={kmh(data.slowestSpeedKmh)} unit={data.slowestSpeedKmh != null ? 'km/h' : undefined} />
        </Stack>
      </Stack>
      <ChartFrame title={t('progressTitle')} icon={<ShowChartIcon />}
        legend={(
          <Stack direction="row" spacing={3}>
            <LegendStat label={t('seriesRide')} value={kmh(current?.averageSpeedKmh)} unit="km/h" color={tokens.chart.tick} />
            <LegendStat label={t('seriesSmoothedTrend')} value={kmh(current?.smoothedSpeedKmh)} unit="km/h" color={tokens.chart.primary} />
          </Stack>
        )}>
        <Box role="img" sx={{ height: { xs: 240, md: 300 } }} aria-label={t('chartAriaLabel')}>
          <ResponsiveContainer>
            <LineChart data={data.rides} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid {...visuals.grid} />
              <XAxis {...visuals.axis} dataKey="startedAt" minTickGap={24} tickFormatter={value => new Date(String(value)).toLocaleDateString(getLocale())} />
              <YAxis {...visuals.axis} width={44} domain={chartDomain} allowDataOverflow tickFormatter={value => speed(Number(value))} />
              <Tooltip {...visuals.tooltip} labelFormatter={value => new Date(String(value)).toLocaleString(getLocale())} />
              <Line dataKey="averageSpeedKmh" name={t('seriesRide')} stroke={tokens.chart.tick} strokeWidth={1.5} dot={{ r: 2.5, fill: tokens.chart.tick }} />
              <Line dataKey="smoothedSpeedKmh" name={t('seriesSmoothedTrend')} stroke={tokens.chart.primary} strokeWidth={3} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </Box>
      </ChartFrame>
      <Box component="section" sx={{ mt: 4 }}>
        <SectionHeader title={t('ridesTitle')} description={t('reverseDirectionNote')} />
        <StatusList ariaLabel={t('tableAriaLabel')}>
          {[...data.rides].reverse().map(ride => (
            <StatusRow
              key={ride.activityId}
              to={`/activities/${ride.activityId}`}
              label={ride.activityName}
              description={[
                new Date(ride.startedAt).toLocaleDateString(getLocale()),
                duration(ride.movingTimeSec),
                ride.averagePowerW != null ? `${ride.averagePowerW} W` : null,
                ride.averageHeartrate != null ? `${ride.averageHeartrate} bpm` : null,
                ride.relativeEffort != null ? `${t('colRelativeEffort')} ${ride.relativeEffort}` : null,
              ].filter(Boolean).join(' · ')}
            >
              <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
                  <StatusPill size="sm" variant="outline" label={t('matchValue', { percent: ride.similarityPercent.toFixed(0) })} />
                </Box>
                <Typography variant="h6" component="span" sx={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                  {ride.averageSpeedKmh != null ? `${speed(ride.averageSpeedKmh)} km/h` : <EmptyValue label={t('noValue')} />}
                </Typography>
              </Stack>
            </StatusRow>
          ))}
        </StatusList>
      </Box>
    </Page>
  );
}
