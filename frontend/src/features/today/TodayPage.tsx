import { Box, Stack } from '@mui/material';
import { useNavigate } from 'react-router-dom';

import EditableDashboard from '@/components/dashboard/EditableDashboard';
import PwaCapabilityBanner from '@/components/PwaCapabilityBanner';
import MorningCheckInCard from '@/features/checkin/MorningCheckInCard';
import TrainingStateCard from '@/features/fitness/TrainingStateCard';
import { useReadiness } from '@/hooks/useAnalytics';
import { useSaveUiPreferences, useUiPreferences } from '@/hooks/useUiPreferences';
import { getLocale, useI18n } from '@/i18n';
import { ErrorState, LoadingState, Page, StatusPill } from '@/ui';

import { todayMessages } from './messages';
import TodayHero from './TodayHero';
import { breakWeeks, readinessBand } from './todayState';
import TodayWidget from './TodayWidget';
import { useNextWorkoutProfile } from './useNextWorkoutProfile';
import { useToday } from './useToday';

export default function TodayPage() {
  const navigate = useNavigate();
  const today = useToday();
  const preferences = useUiPreferences();
  const savePreferences = useSaveUiPreferences();
  // Same query as the check-in card; never blocks the page.
  const readiness = useReadiness();
  const nextProfile = useNextWorkoutProfile(today.data?.nextTraining?.id);
  const t = todayMessages.useT();
  const { t: common } = useI18n();

  if (today.isLoading || preferences.isLoading) {
    return <LoadingState message={t('buildingCockpit')} />;
  }
  if (today.isError || !today.data) {
    return (
      <ErrorState
        title={t('todayErrorTitle')}
        message={t('todayErrorMessage')}
        onRetry={() => void today.refetch()}
      />
    );
  }
  if (preferences.isError || !preferences.data) {
    return (
      <ErrorState
        title={t('layoutErrorTitle')}
        message={t('layoutErrorMessage')}
        onRetry={() => void preferences.refetch()}
      />
    );
  }

  const data = today.data;
  const score = readiness.data?.score;
  const weeksOff = breakWeeks(data.asOf, data.lastActivity?.startedAt);
  const band = readinessBand(score);
  const verdict = weeksOff != null ? t('breakVerdict', { count: weeksOff }) : t(`verdict.${band ?? 'none'}`);
  // Noon keeps the calendar day stable regardless of the runtime timezone.
  const dateCaption = new Date(`${data.asOf}T12:00:00`).toLocaleDateString(getLocale(), { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <Page
      eyebrow={dateCaption}
      title={common('nav.today.label')}
      subtitle={verdict}
      maxWidth={1440}
      meta={(
        <>
          <StatusPill
            size="sm"
            variant="outline"
            label={t(`status.${data.dataStatus}`)}
            tone={data.dataStatus === 'AVAILABLE' ? 'success' : 'neutral'}
          />
          <StatusPill size="sm" variant="outline" label={t(`confidence.${data.confidence.level}`)} />
        </>
      )}
    >
      <PwaCapabilityBanner />
      <Box sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 2fr) minmax(0, 1fr)' },
        gap: 3,
        mb: 3,
        alignItems: 'start',
      }}>
        <TodayHero data={data} readinessScore={score} breakWeeks={weeksOff} nextProfile={nextProfile} navigate={navigate} />
        <Stack spacing={3} sx={{ minWidth: 0 }}>
          <MorningCheckInCard />
          <TrainingStateCard />
        </Stack>
      </Box>
      <EditableDashboard
        preferences={preferences.data}
        saving={savePreferences.isPending}
        onSave={async (nextPreferences) => {
          await savePreferences.mutateAsync(nextPreferences);
        }}
        renderWidget={(widget) => (
          <TodayWidget widget={widget} data={data} navigate={navigate} breakWeeks={weeksOff} nextProfile={nextProfile} />
        )}
      />
    </Page>
  );
}
