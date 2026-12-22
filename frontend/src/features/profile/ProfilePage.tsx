import { Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { lazy, Suspense, useMemo, useState } from 'react';

import ErrorBoundary from '@/components/common/ErrorBoundary';
import NumberField from '@/components/common/NumberField';
import { useReadiness } from '@/features/checkin/useReadiness';
import AchievementsSection from '@/features/profile/components/AchievementsSection';
import FourWeekCyclingSummary from '@/features/profile/components/FourWeekCyclingSummary';
import PersonalRecordWall from '@/features/profile/components/PersonalRecordWall';
import ProfileGallery from '@/features/profile/components/ProfileGallery';
import SeasonWrappedModal from '@/features/profile/components/SeasonWrappedModal';
import StreakHeatmap from '@/features/profile/components/StreakHeatmap';
import SummaryStoryModal from '@/features/profile/components/SummaryStoryModal';
import WeeklyKmBarChart from '@/features/profile/components/WeeklyKmBarChart';
import { useFtpProgress, useProfile, useUpdateProfile } from '@/features/profile/useProfile';
import { PROFILE_LIMITS } from '@/features/settings/athleteProfileForm';
import { useWeeklySummaries } from '@/hooks/useSummaries';
import { getLocale, useI18n } from '@/i18n';
import { Page } from '@/ui';
import { localDate } from '@/utils/localDate';

import { profileMessages } from './messages';
import { buildProfileModel, type EditableThreshold } from './profileModel';
import ProfileView from './ProfileView';

const MmpTrendChart = lazy(() => import('@/features/profile/mmp/MmpTrendChart'));

/** The threshold dialogs: profile field, limits and texts. */
const EDIT = {
  ftp: { field: 'ftpWatts', title: 'dialogs.editFtp', label: 'dialogs.ftpLabel', helper: null },
  lthr: { field: 'lthrBpm', title: 'dialogs.editLthr', label: 'dialogs.lthrLabel', helper: 'dialogs.lthrHelper' },
  hrMax: { field: 'maxHrBpm', title: 'dialogs.editHrMax', label: 'dialogs.hrMaxLabel', helper: 'dialogs.hrMaxHelper' },
} as const;

/** Adapter of the profile: the profile hooks in, `ProfileView` props out (`buildProfileModel`); owns the threshold dialog and the modals. */
export default function ProfilePage() {
  const t = profileMessages.useT();
  const { t: tc } = useI18n();
  const { data: profile } = useProfile();
  const { data: ftpProgress } = useFtpProgress();
  const { data: weekly = [] } = useWeeklySummaries(12);
  const { data: readiness } = useReadiness();
  const updateProfile = useUpdateProfile();
  const [storyOpen, setStoryOpen] = useState(false);
  const [wrappedYear, setWrappedYear] = useState<number | null>(null);
  const [editing, setEditing] = useState<{ key: EditableThreshold; value: string } | null>(null);

  const locale = getLocale();
  const model = useMemo(() => buildProfileModel({ profile, ftpProgress, weekly, readiness, t, locale }), [profile, ftpProgress, weekly, readiness, t, locale]);

  const mmpRange = useMemo(() => {
    const to = new Date();
    const from = new Date();
    from.setDate(to.getDate() - 7 * 12);
    return { from: localDate(from), to: localDate(to) };
  }, []);

  const edit = editing ? EDIT[editing.key] : null;
  const close = () => setEditing(null);
  const save = () => {
    if (!editing || !edit) return;
    const value = parseInt(editing.value, 10);
    const limits = PROFILE_LIMITS[edit.field];
    if (value >= limits.min && value <= limits.max) {
      updateProfile.mutate({ [edit.field]: value }, { onSuccess: close });
    }
  };

  return (
    <Page
      maxWidth={1480}
      breadcrumbs={[
        { label: t('page.breadcrumbToday'), href: '/' },
        { label: t('page.title') },
      ]}
    >
      <ProfileView
        model={model}
        onEdit={(key) => setEditing({ key, value: String(model.thresholds.find((row) => row.key === key)?.current ?? '') })}
        onWeekSummary={() => setStoryOpen(true)}
        onSeasonWrapped={() => setWrappedYear(new Date().getFullYear())}
        sections={{
          trainingSummary: <FourWeekCyclingSummary />,
          weeklyVolume: <WeeklyKmBarChart />,
          activityCalendar: <StreakHeatmap />,
          mmpTrend: (
            <ErrorBoundary>
              <Suspense fallback={<Box sx={{ py: 2, textAlign: 'center' }}>{t('page.loadingChart')}</Box>}>
                <MmpTrendChart from={mmpRange.from} to={mmpRange.to} />
              </Suspense>
            </ErrorBoundary>
          ),
          records: <PersonalRecordWall />,
          achievements: <AchievementsSection />,
          gallery: <ProfileGallery />,
        }}
      />

      <SummaryStoryModal open={storyOpen} onClose={() => setStoryOpen(false)} weeklySummaries={weekly} readiness={readiness} streak={model.streak} />
      {wrappedYear != null ? <SeasonWrappedModal year={wrappedYear} onClose={() => setWrappedYear(null)} /> : null}

      <Dialog open={editing != null} onClose={close} maxWidth="xs" fullWidth>
        {editing && edit ? (
          <>
            <DialogTitle>{t(edit.title)}</DialogTitle>
            <DialogContent>
              <NumberField
                label={t(edit.label)}
                fullWidth
                value={editing.value === '' ? null : Number(editing.value)}
                onChange={(value) => setEditing({ ...editing, value: value == null ? '' : String(value) })}
                {...PROFILE_LIMITS[edit.field]}
                helperText={edit.helper ? t(edit.helper) : undefined}
                sx={{ mt: 1 }}
              />
            </DialogContent>
            <DialogActions>
              <Button onClick={close}>{tc('common.cancel')}</Button>
              <Button variant="contained" disabled={updateProfile.isPending || editing.value === ''} onClick={save}>
                {updateProfile.isPending ? <CircularProgress size={18} /> : t('dialogs.save')}
              </Button>
            </DialogActions>
          </>
        ) : null}
      </Dialog>
    </Page>
  );
}
