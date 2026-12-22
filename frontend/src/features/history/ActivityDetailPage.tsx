import { useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';

import ItemError from '@/components/common/ItemError';
import AiTextCard from '@/features/ai-texts/AiTextCard';
import ActivityFeedbackCard from '@/features/feedback/ActivityFeedbackCard';
import RideCardiacCostCard from '@/features/fitness/RideCardiacCostCard';
import ActivityFormCard from '@/features/form/ActivityFormCard';
import ActivityRoutePreview from '@/features/history/activity/ActivityRoutePreview';
import LapsTab from '@/features/history/activity/LapsTab';
import ActivitySegmentsPanel from '@/features/history/segments/ActivitySegmentsPanel';
import ActivitySensorCard from '@/features/sensors/ActivitySensorCard';
import { useMatchedRide } from '@/hooks/useMatchedRides';
import { useActivitySegments } from '@/hooks/useSegments';
import { getLocale } from '@/i18n';
import { EmptyState, ErrorState, LoadingState, Page } from '@/ui';

import { buildActivityDetailModel, streamStep } from './activityDetailModel';
import ActivityDetailView, { type DetailTab } from './ActivityDetailView';
import { historyMessages } from './messages';
import { useActivityLaps, useActivityStreams, useV2Activity } from './useHistory';

/** Browsing old rides must not cost money: only a fresh ride gets its comment without a click. */
const AUTO_COMMENT_MS = 7 * 86_400_000;
const TABS: DetailTab[] = ['overview', 'analysis', 'laps', 'segments', 'compare'];

/** Adapter of the ride detail: activity, streams, matched rides and segments in, `ActivityDetailView` props out (`buildActivityDetailModel`). */
export default function ActivityDetailPage() {
  const { id } = useParams<{ id: string }>();
  const t = historyMessages.useT();
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((value) => value === params.get('tab')) ?? 'overview';
  const activity = useV2Activity(id);
  // the overview draws the streams, so they load with the page
  const streams = useActivityStreams(id, true);
  const laps = useActivityLaps(id, tab === 'laps');
  const matched = useMatchedRide(id);
  const segments = useActivitySegments(id);

  const data = activity.data;
  const model = useMemo(() => (data ? buildActivityDetailModel({
    activity: data, streams: streams.data, matched: matched.data, segments: segments.data, t, locale: getLocale(),
  }) : null), [data, streams.data, matched.data, segments.data, t]);

  if (activity.isLoading) return <LoadingState message={t('detail.loadingSummary')} />;
  if (!data || !model) {
    return <ItemError error={activity.error} missingTitle={t('detail.notFoundTitle')} backTo="/activities" backLabel={t('detail.backToList')} onRetry={() => void activity.refetch()} />;
  }

  const changeTab = (next: DetailTab) => {
    const updated = new URLSearchParams(params);
    if (next === 'overview') updated.delete('tab'); else updated.set('tab', next);
    setParams(updated);
  };

  const streamFallback = streams.isLoading ? <LoadingState message={t('detail.loadingStreams')} />
    : streams.isError ? <ErrorState message={t('detail.streamsError')} onRetry={() => void streams.refetch()} />
      : undefined;

  const lapsBody = laps.isLoading ? <LoadingState message={t('detail.loadingLaps')} />
    : laps.isError ? <ErrorState message={t('detail.lapsError')} onRetry={() => void laps.refetch()} />
      : laps.data?.length ? (
        <LapsTab
          laps={laps.data}
          sportType={data.sportType}
          altitudeStream={streams.data?.altitude}
          powerStream={streams.data?.power}
          heartrateStream={streams.data?.heartrate}
          velocityStream={streams.data?.velocity}
          timeStream={streams.data?.time}
          streamStep={streamStep(streams.data)}
          deviceWatts={data.deviceWatts}
        />
      ) : <EmptyState title={t('detail.noLapsTitle')} />;

  return (
    <Page maxWidth={1480} breadcrumbs={[{ label: t('detail.history'), href: '/activities' }, { label: data.name }]}>
      <ActivityDetailView
        model={model}
        tab={tab}
        onTabChange={changeTab}
        map={<ActivityRoutePreview activityName={data.name} summaryPolyline={data.summaryPolyline} height="100%" priority />}
        streamFallback={streamFallback}
        feedback={(
          <>
            <ActivityFeedbackCard activityId={data.id} />
            <AiTextCard key={data.id} subject={`rides/${data.id}`} auto={Date.now() - Date.parse(data.startedAt) < AUTO_COMMENT_MS} />
          </>
        )}
        analysis={(
          <>
            <RideCardiacCostCard activityId={data.id} />
            <ActivityFormCard activityId={data.id} />
            <ActivitySensorCard activityId={data.id} />
          </>
        )}
        laps={lapsBody}
        segments={<ActivitySegmentsPanel activityId={data.id} />}
      />
    </Page>
  );
}
