import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ShowChartOutlinedIcon from '@mui/icons-material/ShowChartOutlined';
import { Box, Button, Grid, Stack, Typography } from '@mui/material';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

import ActivityMetricGrid from '@/components/activity/ActivityMetricGrid';
import ActivityRoutePreview from '@/components/activity/ActivityRoutePreview';
import LapsTab from '@/components/activity/LapsTab';
import ActivityStreamsChart from '@/components/ActivityStreamsChart';
import MatchedRideCard from '@/components/matched-rides/MatchedRideCard';
import ActivitySegmentsPanel from '@/components/segments/ActivitySegmentsPanel';
import ActivityFeedbackCard from '@/features/feedback/ActivityFeedbackCard';
import RideCardiacCostCard from '@/features/fitness/RideCardiacCostCard';
import ActivityFormCard from '@/features/form/ActivityFormCard';
import ActivitySensorCard from '@/features/sensors/ActivitySensorCard';
import { getLocale } from '@/i18n';
import {
  EmptyState, EmptyValue, ErrorState, LoadingState, Metric, Page, ProfileBand, SectionHeader, SegmentedTabs, StatusPill, Surface,
  Widget,
} from '@/ui';

import { historyMessages } from './messages';
import { useActivityLaps, useActivityStreams, useV2Activity } from './useHistory';

type DetailTab = 'overview' | 'analysis' | 'laps' | 'segments';

function formatNumber(value?: number | null, digits = 0) {
  return value == null ? null : value.toLocaleString(getLocale(), { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

function formatDuration(totalSec: number) {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const sec = Math.floor(totalSec % 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

export default function ActivityDetailV2Page() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const t = historyMessages.useT();
  const [params, setParams] = useSearchParams();
  const requestedTab = params.get('tab');
  const tab: DetailTab = requestedTab === 'analysis' || requestedTab === 'laps' || requestedTab === 'segments' ? requestedTab : 'overview';
  const activity = useV2Activity(id);
  const streams = useActivityStreams(id, tab === 'analysis' || tab === 'laps');
  const laps = useActivityLaps(id, tab === 'laps');

  if (activity.isLoading) return <LoadingState message={t('detail.loadingSummary')} />;
  if (activity.isError || !activity.data) return <ErrorState title={t('detail.notFoundTitle')} message={t('detail.notFoundMessage')} />;

  const data = activity.data;
  const streamData = streams.data;
  const lapData = laps.data ?? [];
  const changeTab = (next: DetailTab) => {
    const updated = new URLSearchParams(params);
    if (next === 'overview') updated.delete('tab'); else updated.set('tab', next);
    setParams(updated);
  };

  const powerLabel = data.deviceWatts === true ? t('detail.powerMeasured')
    : data.deviceWatts === false ? t('detail.powerEstimated') : t('detail.powerUnknown');

  const keyNumbers: Array<{ label: string; value: string | null; unit?: string; isPower?: boolean }> = [
    { label: t('detail.distance'), value: data.distanceM != null ? formatNumber(data.distanceM / 1000, 1) : null, unit: 'km' },
    { label: t('detail.time'), value: data.movingTimeSec != null ? formatDuration(data.movingTimeSec) : null },
    { label: powerLabel, value: formatNumber(data.avgPowerW), unit: 'W', isPower: true },
    { label: t('detail.heartRate'), value: formatNumber(data.avgHeartrate), unit: 'bpm' },
    { label: t('detail.elevationGain'), value: formatNumber(data.elevationGainM), unit: 'm' },
    { label: t('detail.cadence'), value: formatNumber(data.avgCadence), unit: 'rpm' },
  ];
  const altitude = (streamData?.altitude ?? []).filter((value): value is number => value != null);
  const altitudeRange = altitude.length > 1
    ? { min: Math.round(Math.min(...altitude)), max: Math.round(Math.max(...altitude)) }
    : { min: 0, max: 0 };

  return (
    <Page
      maxWidth={1200}
      breadcrumbs={[{ label: t('detail.history'), href: '/activities' }, { label: data.name }]}
      title={data.name}
      subtitle={`${new Date(data.startedAt).toLocaleString(getLocale())} · ${data.sportType}`}
      actions={<Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/activities')}>{t('detail.history')}</Button>}
    >
      <Surface variant="accent" padding="none">
        <Grid container spacing={2} sx={{ p: { xs: 2, md: 2.5 } }}>
          {keyNumbers.map(({ label, value, unit, isPower }) => (
            <Grid key={label} size={{ xs: 6, sm: 4, md: 2 }}>
              <Metric
                variant="stat"
                size="lg"
                label={label}
                value={value ?? <EmptyValue label={t('detail.noData')} />}
                unit={value != null ? unit : undefined}
                tone={isPower && value != null ? 'primary' : undefined}
              />
            </Grid>
          ))}
        </Grid>
      </Surface>
      <Box sx={{ mt: 2.5 }}>
        <SegmentedTabs
          value={tab}
          onChange={(value) => changeTab(value as DetailTab)}
          ariaLabel={t('detail.sectionsAriaLabel')}
          items={[
            { value: 'overview', label: t('detail.tabOverview') },
            { value: 'analysis', label: t('detail.tabAnalysis') },
            { value: 'laps', label: t('detail.tabLaps') },
            { value: 'segments', label: t('detail.tabSegments') },
          ]}
        />
      </Box>
      <Box sx={{ mt: 2.5 }}>
        {tab === 'overview' && (
          // Two columns on desktop: map + route sections on the left, summary + ride notes on the right (spans both rows).
          <Box sx={{
            display: 'grid', columnGap: 4, rowGap: 4, alignItems: 'start',
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 7fr) minmax(0, 5fr)' },
            gridTemplateRows: { md: 'auto 1fr' },
            gridTemplateAreas: { xs: '"map" "side" "main"', md: '"map side" "main side"' },
          }}>
            <Surface padding="none" sx={{ gridArea: 'map', overflow: 'hidden' }}>
              <ActivityRoutePreview
                activityName={data.name}
                summaryPolyline={data.summaryPolyline}
                height={380}
                priority
              />
            </Surface>
            <Stack spacing={4} sx={{ gridArea: 'side', minWidth: 0 }}>
              <Box component="section">
                <SectionHeader title={t('detail.summaryTitle')} />
                {data.description
                  ? <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap', px: 1, mb: 1 }}>{data.description}</Typography>
                  : <Typography component="div" sx={{ px: 1, mb: 1 }}><EmptyValue label={t('detail.noDescription')} showLabel /></Typography>}
                <ActivityMetricGrid metrics={data.metrics} ariaLabel={t('detail.metricsTitle')} />
              </Box>
              <ActivityFeedbackCard activityId={data.id} />
              <RideCardiacCostCard activityId={data.id} />
              <ActivitySensorCard activityId={data.id} />
            </Stack>
            <Stack spacing={4} sx={{ gridArea: 'main', minWidth: 0 }}>
              <MatchedRideCard activityId={data.id} />
              <ActivityFormCard activityId={data.id} />
            </Stack>
          </Box>
        )}

        {tab === 'analysis' && (
          <Widget
            title={t('detail.sessionTitle')}
            icon={<ShowChartOutlinedIcon />}
            action={streamData != null && streamData.returnedPoints > 0 ? <StatusPill size="sm" label={t('detail.pointsRatio', { returned: streamData.returnedPoints, original: streamData.originalPoints })} /> : undefined}
          >
            {streams.isLoading ? <LoadingState message={t('detail.loadingStreams')} /> : null}
            {streams.isError ? <ErrorState message={t('detail.streamsError')} onRetry={() => void streams.refetch()} /> : null}
            {streamData != null && streamData.returnedPoints > 0 ? (
              <>
                {altitude.length > 1 ? (
                  <Box sx={{ mb: 2.5 }}>
                    <Stack direction="row" spacing={1} sx={{ alignItems: 'baseline', justifyContent: 'space-between', mb: 1 }}>
                      <Typography variant="subtitle2" component="h3">{t('detail.elevationProfile')}</Typography>
                      <Typography variant="body2" sx={{ color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>
                        {t('detail.elevationRange', altitudeRange)}
                      </Typography>
                    </Stack>
                    <ProfileBand
                      values={altitude}
                      height={64}
                      ariaLabel={t('detail.elevationProfileAriaLabel', altitudeRange)}
                    />
                  </Box>
                ) : null}
                <ActivityStreamsChart
                  timeStream={streamData.time ?? null}
                  powerStream={streamData.power ?? null}
                  heartrateStream={streamData.heartrate ?? null}
                  cadenceStream={streamData.cadence ?? null}
                  altitudeStream={streamData.altitude ?? null}
                />
              </>
            ) : streamData ? <EmptyState title={t('detail.noStreamsTitle')} description={t('detail.noStreamsDescription')} /> : null}
          </Widget>
        )}

        {tab === 'laps' && (
          <Surface padding="none">
            {laps.isLoading ? <LoadingState message={t('detail.loadingLaps')} /> : null}
            {laps.isError ? <ErrorState message={t('detail.lapsError')} onRetry={() => void laps.refetch()} /> : null}
            {lapData.length > 0 ? (
              <Box sx={{ p: { xs: 1.5, md: 2.5 } }}>
                <LapsTab
                  laps={lapData}
                  sportType={data.sportType}
                  altitudeStream={streamData?.altitude}
                  powerStream={streamData?.power}
                  heartrateStream={streamData?.heartrate}
                  velocityStream={streamData?.velocity}
                  timeStream={streamData?.time}
                />
              </Box>
            ) : laps.data ? <EmptyState title={t('detail.noLapsTitle')} /> : null}
          </Surface>
        )}
        {tab === 'segments' && <ActivitySegmentsPanel activityId={data.id} />}
      </Box>
    </Page>
  );
}
