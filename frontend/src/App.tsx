import { lazy, Suspense, type ComponentType, type LazyExoticComponent, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';

import ErrorBoundary from '@/components/common/ErrorBoundary';
import AppLayout from '@/components/layout/AppLayout';
import { useI18n } from '@/i18n';
import LoadingState from '@/ui/feedback/LoadingState';

const TodayPage = lazy(() => import('@/features/today/TodayPage'));
const MorePage = lazy(() => import('@/features/more/MorePage'));
const ProfilePage = lazy(() => import('@/features/profile/ProfilePage'));
const ActivitiesPage = lazy(() => import('@/features/history/HistoryPage'));
const ActivityDetailPage = lazy(() => import('@/features/history/ActivityDetailPage'));
const AnalyticsPage = lazy(() => import('@/features/analysis/AnalysisPage'));
const TrainingPlanPage = lazy(() => import('@/features/plan/PlanPage'));
const HealthPage = lazy(() => import('@/features/health/HealthPage'));
const WeightPage = lazy(() => import('@/features/weight/WeightPage'));
const WeatherPage = lazy(() => import('@/features/weather/WeatherPage'));
const DataJobsPage = lazy(() => import('@/features/data/DataJobsPage'));
const RoutePlannerPage = lazy(() => import('@/features/routes/RoutePlannerPage'));
const SettingsPage = lazy(() => import('@/features/settings/SettingsPage'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));
const SegmentsPage = lazy(() => import('@/features/segments/SegmentsPage'));
const SegmentDetailPage = lazy(() => import('@/features/segments/SegmentDetailPage'));
const MatchedRidesPage = lazy(() => import('@/features/matched-rides/MatchedRidesPage'));
const ScheduledWorkoutPage = lazy(() => import('@/features/workout/ScheduledWorkoutPage'));
const WorkoutPlayerPage = lazy(() => import('@/features/workout/WorkoutPlayerPage'));

type LazyPageComponent = LazyExoticComponent<ComponentType>;

function PageLoading() {
  const { t } = useI18n();
  return <LoadingState message={t('common.loadingPage')} />;
}

/** One broken screen keeps the menu, and going to another screen clears the error. */
function PageBoundary({ children }: { children: ReactNode }) {
  return <ErrorBoundary resetKey={useLocation().pathname}>{children}</ErrorBoundary>;
}

function renderLazyPage(Page: LazyPageComponent) {
  return (
    <PageBoundary>
      <Suspense fallback={<PageLoading />}>
        <Page />
      </Suspense>
    </PageBoundary>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/workout/:executionId" element={renderLazyPage(WorkoutPlayerPage)} />
      <Route element={<AppLayout />}>
        <Route path="/" element={renderLazyPage(TodayPage)} />
        <Route path="/dashboard" element={<Navigate to="/" replace />} />
        <Route path="/profile" element={renderLazyPage(ProfilePage)} />
        <Route path="/activities" element={renderLazyPage(ActivitiesPage)} />
        <Route path="/activities/:id" element={renderLazyPage(ActivityDetailPage)} />
        <Route path="/segments" element={renderLazyPage(SegmentsPage)} />
        <Route path="/segments/:id" element={renderLazyPage(SegmentDetailPage)} />
        <Route path="/matched-rides/:routeGroupId" element={renderLazyPage(MatchedRidesPage)} />
        <Route path="/analytics" element={renderLazyPage(AnalyticsPage)} />
        <Route path="/training" element={renderLazyPage(TrainingPlanPage)} />
        <Route path="/training/workouts/:id" element={renderLazyPage(ScheduledWorkoutPage)} />
        <Route path="/health" element={renderLazyPage(HealthPage)} />
        <Route path="/weather" element={renderLazyPage(WeatherPage)} />
        <Route path="/more" element={renderLazyPage(MorePage)} />
        <Route path="/routes" element={renderLazyPage(RoutePlannerPage)} />
        <Route path="/route-planner" element={<Navigate to="/routes" replace />} />
        <Route path="/weight" element={renderLazyPage(WeightPage)} />
        <Route path="/priorities" element={<Navigate to="/analytics" replace />} />
        <Route path="/coach" element={<Navigate to="/" replace />} />
        <Route path="/timeline" element={<Navigate to="/activities" replace />} />
        <Route path="/performance" element={<Navigate to="/analytics" replace />} />
        <Route path="/adaptive-coach" element={<Navigate to="/" replace />} />
        <Route path="/ai-v2" element={<Navigate to="/" replace />} />
        <Route path="/ai-predictions" element={<Navigate to="/" replace />} />
        <Route path="/data" element={renderLazyPage(DataJobsPage)} />
        <Route path="/settings" element={renderLazyPage(SettingsPage)} />
        <Route path="/admin" element={<Navigate to="/data" replace />} />
        <Route path="*" element={renderLazyPage(NotFoundPage)} />
      </Route>
    </Routes>
  );
}
