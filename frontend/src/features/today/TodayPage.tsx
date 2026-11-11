import { Box, Stack } from '@mui/material';
import { Fragment } from 'react';
import { useNavigate } from 'react-router-dom';

import EditableDashboard from '@/components/dashboard/EditableDashboard';
import PwaCapabilityBanner from '@/components/PwaCapabilityBanner';
import MorningCheckInCard from '@/features/checkin/MorningCheckInCard';
import { useReadiness } from '@/hooks/useAnalytics';
import { useSaveUiPreferences, useUiPreferences } from '@/hooks/useUiPreferences';
import { getLocale, useI18n } from '@/i18n';
import type { DashboardWidget } from '@/types/uiPreferences';
import { ErrorState, LoadingState, Page, PageHeader, StatusList, WidgetCell, WidgetGrid } from '@/ui';

import { todayMessages } from './messages';
import TodayHero from './TodayHero';
import { breakWeeks, readinessBand } from './todayState';
import TodayTrainingState from './TodayTrainingState';
import TodayWidget, { isTodaySection } from './TodayWidget';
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

  const renderWidget = (widget: DashboardWidget) => (
    <TodayWidget widget={widget} data={data} navigate={navigate} breakWeeks={weeksOff} nextProfile={nextProfile} />
  );

  return (
    <Page maxWidth={1440}>
      <PwaCapabilityBanner />
      <Stack spacing={{ xs: 4, md: 5 }}>
        <WidgetGrid>
          <WidgetCell span={8} tablet={12}>
            <PageHeader eyebrow={dateCaption} title={common('nav.today.label')} description={verdict} />
            <TodayHero data={data} readinessScore={score} breakWeeks={weeksOff} nextProfile={nextProfile} navigate={navigate} />
          </WidgetCell>
          <WidgetCell span={4} tablet={12}>
            <MorningCheckInCard />
          </WidgetCell>
        </WidgetGrid>
        <TodayTrainingState />
        <EditableDashboard
          preferences={preferences.data}
          saving={savePreferences.isPending}
          resizable={false}
          onSave={async (nextPreferences) => {
            await savePreferences.mutateAsync(nextPreferences);
          }}
          // Editing uses the sortable grid; each row widget sits in its own list there.
          renderWidget={(widget) => (isTodaySection(widget.type) ? renderWidget(widget)
            : <StatusList ariaLabel={widget.settings.title || t(`widgetTitles.${widget.type}`)}>{renderWidget(widget)}</StatusList>)}
          renderView={(widgets) => {
            const sections = widgets.filter(widget => isTodaySection(widget.type));
            const rows = widgets.filter(widget => !isTodaySection(widget.type));
            return (
              <WidgetGrid>
                {sections.length > 0 ? (
                  <WidgetCell span={rows.length > 0 ? 6 : 12} tablet={12}>
                    <Stack spacing={4}>{sections.map(widget => <Box key={widget.id}>{renderWidget(widget)}</Box>)}</Stack>
                  </WidgetCell>
                ) : null}
                {rows.length > 0 ? (
                  <WidgetCell span={sections.length > 0 ? 6 : 12} tablet={12}>
                    <StatusList ariaLabel={t('todayList')}>
                      {rows.map(widget => <Fragment key={widget.id}>{renderWidget(widget)}</Fragment>)}
                    </StatusList>
                  </WidgetCell>
                ) : null}
              </WidgetGrid>
            );
          }}
        />
      </Stack>
    </Page>
  );
}
