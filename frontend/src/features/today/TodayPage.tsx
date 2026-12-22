import { useMemo } from 'react';

import AiTextCard from '@/features/ai-texts/AiTextCard';
import MorningCheckInCard from '@/features/checkin/MorningCheckInCard';
import { useReadiness } from '@/features/checkin/useReadiness';
import { fitnessMessages } from '@/features/fitness/messages';
import { useForecast, useLatestTrainingState } from '@/features/fitness/useFitness';
import { useWeatherGradient, useWeatherLocations } from '@/features/weather/useWeather';
import { useWeeklySummaries } from '@/hooks/useSummaries';
import { getLocale, useI18n } from '@/i18n';
import PwaCapabilityBanner from '@/pwa/PwaCapabilityBanner';
import { ErrorState, LoadingState, Page, RouteTrace } from '@/ui';
import { routeGeometryFromPolyline } from '@/utils/map';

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
  const forecast = useForecast();
  const weekly = useWeeklySummaries(WEEKS);
  const locations = useWeatherLocations();
  const activeLocation = locations.data?.find((location) => location.active) ?? locations.data?.[0];
  const weather = useWeatherGradient(activeLocation?.name);
  const t = todayMessages.useT();
  const f = fitnessMessages.useT();
  const { t: common } = useI18n();

  const data = today.data;
  const fromHour = new Date().getHours();
  const model = useMemo(() => (data ? buildTodayModel({
    data,
    t,
    f,
    title: common('nav.today.label'),
    locale: getLocale(),
    readinessScore: readiness.data?.score,
    nextProfile,
    trainingState: trainingState.data,
    weeklyLoad: [...(weekly.data ?? [])].sort((a, b) => a.weekStart.localeCompare(b.weekStart)).flatMap((week) => (week.totalTss == null ? [] : [Math.round(week.totalTss)])), // an unknown week is no 0
    weather: weather.data,
    fromHour,
    forecast: forecast.data,
  }) : null), [data, t, f, common, readiness.data?.score, nextProfile, trainingState.data, weekly.data, weather.data, fromHour, forecast.data]);

  if (today.isLoading) return <LoadingState message={t('buildingCockpit')} />;
  if (today.isError || !model || !data) {
    return <ErrorState title={t('todayErrorTitle')} message={t('todayErrorMessage')} onRetry={() => void today.refetch()} />;
  }

  const last = routeGeometryFromPolyline(data.lastActivity?.summaryPolyline);

  return (
    <Page maxWidth={1480}>
      <PwaCapabilityBanner />
      <TodayView
        model={model}
        checkIn={<MorningCheckInCard />}
        explanation={<AiTextCard key={data.asOf} subject="today" auto />}
        route={data.lastActivity ? <RouteTrace variant="panel" path={last?.path ?? null} start={last?.start} end={last?.end} height={200} data-testid="lightweight-route-preview" ariaLabel={t('routeTraceAriaLabel', { name: data.lastActivity?.name ?? '' })} emptyLabel={t('noRoute')} /> : undefined}
      />
    </Page>
  );
}
