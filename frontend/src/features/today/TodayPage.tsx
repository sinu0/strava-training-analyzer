import { useMemo } from 'react';

import LightweightRoutePreview from '@/components/activity/LightweightRoutePreview';
import PwaCapabilityBanner from '@/components/PwaCapabilityBanner';
import MorningCheckInCard from '@/features/checkin/MorningCheckInCard';
import { useReadiness } from '@/features/checkin/useReadiness';
import { fitnessMessages } from '@/features/fitness/messages';
import { useLatestTrainingState } from '@/features/fitness/useFitness';
import { useWeatherGradient, useWeatherLocations } from '@/features/weather/useWeather';
import { useWeeklySummaries } from '@/hooks/useSummaries';
import { getLocale, useI18n } from '@/i18n';
import { ErrorState, LoadingState, Page } from '@/ui';

import { todayMessages } from './messages';
import { buildTodayModel } from './todayModel';
import TodayView from './TodayView';
import { useNextWorkoutProfile } from './useNextWorkoutProfile';
import { useToday } from './useToday';

const WEEKS = 8;

/** Adapter of the Today screen: the hooks in, `TodayViewModel` out (`buildTodayModel`). Only `useToday` blocks the page. */
export default function TodayPage() {
  const today = useToday();
  const readiness = useReadiness();
  const nextProfile = useNextWorkoutProfile(today.data?.nextTraining?.id);
  const trainingState = useLatestTrainingState();
  const weekly = useWeeklySummaries(WEEKS);
  const locations = useWeatherLocations();
  const activeLocation = locations.data?.find((location) => location.active) ?? locations.data?.[0];
  const weather = useWeatherGradient(activeLocation?.name);
  const t = todayMessages.useT();
  const f = fitnessMessages.useT();
  const { t: common } = useI18n();

  const data = today.data;
  const model = useMemo(() => (data ? buildTodayModel({
    data,
    t,
    f,
    title: common('nav.today.label'),
    locale: getLocale(),
    readinessScore: readiness.data?.score,
    nextProfile,
    trainingState: trainingState.data,
    weeklyLoad: [...(weekly.data ?? [])].sort((a, b) => a.weekStart.localeCompare(b.weekStart)).map((week) => Math.round(week.totalTss)),
    weather: weather.data,
  }) : null), [data, t, f, common, readiness.data?.score, nextProfile, trainingState.data, weekly.data, weather.data]);

  if (today.isLoading) return <LoadingState message={t('buildingCockpit')} />;
  if (today.isError || !model || !data) {
    return <ErrorState title={t('todayErrorTitle')} message={t('todayErrorMessage')} onRetry={() => void today.refetch()} />;
  }

  return (
    <Page maxWidth={1480}>
      <PwaCapabilityBanner />
      <TodayView
        model={model}
        checkIn={<MorningCheckInCard />}
        route={data.lastActivity ? <LightweightRoutePreview activityName={data.lastActivity.name} summaryPolyline={data.lastActivity.summaryPolyline} height={200} /> : undefined}
      />
    </Page>
  );
}
