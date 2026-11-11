import BarChartIcon from '@mui/icons-material/BarChart';
import BoltIcon from '@mui/icons-material/BoltOutlined';
import DirectionsBikeIcon from '@mui/icons-material/DirectionsBikeOutlined';
import EditIcon from '@mui/icons-material/EditOutlined';
import FavoriteIcon from '@mui/icons-material/FavoriteBorderOutlined';
import FitnessCenterIcon from '@mui/icons-material/FitnessCenterOutlined';
import MonitorHeartIcon from '@mui/icons-material/MonitorHeartOutlined';
import TrendingUpIcon from '@mui/icons-material/TrendingUpOutlined';
import WhatshotIcon from '@mui/icons-material/WhatshotOutlined';
import {
  Box, Typography, Avatar, Button, IconButton,
  Dialog, DialogTitle, DialogContent, DialogActions, TextField, CircularProgress,
} from '@mui/material';
import { useMemo, lazy, Suspense, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { profileMessages } from '@/components/profile/messages';
import { PROFILE_LIMITS } from '@/features/settings/athleteProfileForm';
import { useI18n } from '@/i18n';
import { EmptyValue, Page, PageHeader, StatusList, StatusPill, StatusRow, useTokens, Widget } from '@/ui';
import { localDate } from '@/utils/localDate';

import ErrorBoundary from '../components/common/ErrorBoundary';
import AchievementsSection from '../components/profile/AchievementsSection';
import FourWeekCyclingSummary from '../components/profile/FourWeekCyclingSummary';
import PersonalRecordWall from '../components/profile/PersonalRecordWall';
import ProfileGallery from '../components/profile/ProfileGallery';
import StreakHeatmap from '../components/profile/StreakHeatmap';
import SummaryStoryModal from '../components/profile/SummaryStoryModal';
import WeeklyKmBarChart from '../components/profile/WeeklyKmBarChart';
import SeasonWrappedModal from '../components/SeasonWrappedModal';
import { useProfile, useUpdateProfile, useWeeklySummaries, useFtpProgress, useReadiness } from '../hooks/useAnalytics';
import { formatDistance } from '../utils/formatters';

const MmpTrendChart = lazy(() => import('../components/analytics/MmpTrendChart'));

export default function ProfilePage() {
  const t = profileMessages.useT();
  const tokens = useTokens();
  const { t: tc } = useI18n();
  const { data: profile } = useProfile();
  const { data: ftpProgress } = useFtpProgress();
  const { data: weekly = [] } = useWeeklySummaries(12);
  const { data: readiness } = useReadiness();
  const latestWeek = weekly.length ? weekly[0] : undefined;
  const navigate = useNavigate();
  const [storyOpen, setStoryOpen] = useState(false);
  const [ftpDialogOpen, setFtpDialogOpen] = useState(false);
  const [ftpInput, setFtpInput] = useState('');
  const [lthrDialogOpen, setLthrDialogOpen] = useState(false);
  const [lthrInput, setLthrInput] = useState('');
  const [hrMaxDialogOpen, setHrMaxDialogOpen] = useState(false);
  const [hrMaxInput, setHrMaxInput] = useState('');
  const [wrappedYear, setWrappedYear] = useState<number | null>(null);
  const updateProfile = useUpdateProfile();

  // Training streak: consecutive weeks with at least one activity
  const streak = useMemo(() => {
    let count = 0;
    for (const w of weekly) {
      if (w.activityCount > 0) count++;
      else break;
    }
    return count;
  }, [weekly]);

  const fromTo = useMemo(() => {
    const to = new Date();
    const from = new Date();
    from.setDate(to.getDate() - 7 * 12);
    const fmt = (d: Date) => localDate(d);
    return { from: fmt(from), to: fmt(to) };
  }, []);

  const initials = profile?.name
    ? profile.name.split(' ').map((p: string) => p[0]).slice(0, 2).join('').toUpperCase()
    : 'KP';

  const noData = <EmptyValue label={t('stats.noData')} showLabel />;
  const value = (text: string | number | null | undefined) =>
    text == null || text === '' ? noData : <Typography variant="h6" component="span">{text}</Typography>;
  const editButton = (label: string, onClick: () => void) => (
    <IconButton aria-label={label} onClick={onClick} size="small" sx={{ ml: 1 }}><EditIcon fontSize="small" /></IconButton>
  );
  const ftp = profile?.ftpWatts ?? ftpProgress?.currentFtp;

  return (
    <Page
      breadcrumbs={[
        { label: t('page.breadcrumbDashboard'), href: '/' },
        { label: t('page.title') },
      ]}
      maxWidth={900}
    >
      <PageHeader
        title={<Box component="span" sx={tokens.type.display}>{t('page.title')}</Box>}
        description={t('page.subtitle')}
        actions={(
          <Box role="group" aria-label={t('page.actionsLabel')} sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            <Button variant="contained" size="small" onClick={() => setStoryOpen(true)}>{t('page.weekSummary')}</Button>
            <Button variant="outlined" size="small" startIcon={<BarChartIcon />} onClick={() => navigate('/analytics')}>
              {t('page.fullAnalysis')}
            </Button>
            <Button variant="outlined" size="small" onClick={() => setWrappedYear(new Date().getFullYear())}>
              {t('page.seasonWrapped')}
            </Button>
          </Box>
        )}
      />
      <Box sx={{ pb: 4, display: 'flex', flexDirection: 'column', gap: { xs: 3, md: 4 } }}>

      <Box component="section" aria-label={t('stats.listLabel')}>
        <Box data-testid="profile-hero-identity" sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
          <Avatar sx={{ width: 64, height: 64, fontSize: 24, fontWeight: tokens.type.weight.display, bgcolor: 'primary.main', color: 'primary.contrastText' }}>
            {initials}
          </Avatar>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="h5" component="h2">{profile?.name ?? t('page.defaultName')}</Typography>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 0.75 }}>
              <StatusPill
                size="sm"
                variant="outline"
                tone={profile?.stravaConnected ? 'success' : 'neutral'}
                label={profile?.stravaConnected ? t('page.stravaConnected') : t('page.stravaDisconnected')}
              />
              {profile?.createdAt ? (
                <StatusPill size="sm" variant="outline" tone="neutral" label={t('page.since', { year: new Date(profile.createdAt).getFullYear() })} />
              ) : null}
            </Box>
          </Box>
        </Box>

        <StatusList ariaLabel={t('stats.listLabel')}>
          <StatusRow icon={<BoltIcon />} label="FTP" description={t('stats.ftpDescription')}>
            {value(ftp != null ? `${ftp} W` : null)}
            {editButton(t('dialogs.editFtp'), () => { setFtpInput(String(ftp ?? '')); setFtpDialogOpen(true); })}
          </StatusRow>
          <StatusRow icon={<FitnessCenterIcon />} label={t('stats.weight')} description={t('stats.weightDescription')}>
            {value(profile?.weightKg ? `${profile.weightKg} kg` : null)}
          </StatusRow>
          <StatusRow icon={<MonitorHeartIcon />} label="LTHR" description={t('stats.lthrDescription')}>
            {value(profile?.lthrBpm != null ? `${profile.lthrBpm} bpm` : null)}
            {editButton(t('dialogs.editLthr'), () => { setLthrInput(String(profile?.lthrBpm ?? '')); setLthrDialogOpen(true); })}
          </StatusRow>
          <StatusRow icon={<FavoriteIcon />} label="HRmax" description={t('stats.hrMaxDescription')}>
            {value(profile?.maxHrBpm != null ? `${profile.maxHrBpm} bpm` : null)}
            {editButton(t('dialogs.editHrMax'), () => { setHrMaxInput(String(profile?.maxHrBpm ?? '')); setHrMaxDialogOpen(true); })}
          </StatusRow>
          <StatusRow icon={<TrendingUpIcon />} label="CTL" description={t('stats.ctlDescription')}>
            {value(readiness?.ctl != null ? Math.round(readiness.ctl) : null)}
          </StatusRow>
          <StatusRow icon={<DirectionsBikeIcon />} label={t('stats.weekDistance')} description={t('stats.weekDistanceDescription')}>
            {value(latestWeek ? formatDistance(latestWeek.totalDistanceM) : null)}
          </StatusRow>
          <StatusRow icon={<WhatshotIcon />} label={t('stats.streak')} description={t('stats.streakTooltip')}>
            {value(weekly.length ? streak : null)}
          </StatusRow>
        </StatusList>
      </Box>

      {/* ── 4-week cycling summary ────────────────────── */}
      <Widget title={t('widgets.trainingSummary')} subtitle={t('widgets.trainingSummarySubtitle')}>
        <FourWeekCyclingSummary />
      </Widget>

      {/* ── Streak heatmap ──────────────────────────────── */}
      <Widget title={t('widgets.activityCalendar')} subtitle={t('widgets.activityCalendarSubtitle')}>
        <StreakHeatmap />
      </Widget>

      {/* ── Gallery ──────────────────────────────────── */}
      <Widget title={t('widgets.gallery')}>
        <ProfileGallery />
      </Widget>

      {/* ── Weekly km bar chart ──────────────────────── */}
      <Widget title={t('widgets.weeklyVolume')}>
        <WeeklyKmBarChart />
      </Widget>

      {/* ── MMP Trend ─────────────────────────────────── */}
      <Widget title={t('widgets.mmpTrend')}>
        <ErrorBoundary>
          <Suspense fallback={<Box sx={{ color: 'text.secondary', py: 2, textAlign: 'center' }}>{t('page.loadingChart')}</Box>}>
            <MmpTrendChart from={fromTo.from} to={fromTo.to} />
          </Suspense>
        </ErrorBoundary>
      </Widget>

      {/* ── Achievements ─────────────────────────── */}
      <Widget title={t('widgets.achievements')}>
        <AchievementsSection />
      </Widget>

      <Widget title={t('widgets.records')} subtitle={t('widgets.recordsSubtitle')}>
        <PersonalRecordWall />
      </Widget>

      <SummaryStoryModal
        open={storyOpen}
        onClose={() => setStoryOpen(false)}
        weeklySummaries={weekly}
        readiness={readiness}
        streak={streak}
      />

      {wrappedYear != null && (
        <SeasonWrappedModal year={wrappedYear} onClose={() => setWrappedYear(null)} />
      )}

      <Dialog open={ftpDialogOpen} onClose={() => setFtpDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{t('dialogs.editFtp')}</DialogTitle>
        <DialogContent>
          <TextField
            label="FTP (W)"
            type="number"
            fullWidth
            value={ftpInput}
            onChange={(e) => setFtpInput(e.target.value)}
            slotProps={{ htmlInput: PROFILE_LIMITS.ftpWatts }}
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFtpDialogOpen(false)}>{tc('common.cancel')}</Button>
          <Button
            variant="contained"
            disabled={updateProfile.isPending}
            onClick={() => {
              const val = parseInt(ftpInput, 10);
              if (val >= PROFILE_LIMITS.ftpWatts.min && val <= PROFILE_LIMITS.ftpWatts.max) {
                updateProfile.mutate(
                  { ftpWatts: val },
                  { onSuccess: () => setFtpDialogOpen(false) },
                );
              }
            }}
          >
            {updateProfile.isPending ? <CircularProgress size={18} /> : t('dialogs.save')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={lthrDialogOpen} onClose={() => setLthrDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{t('dialogs.editLthr')}</DialogTitle>
        <DialogContent>
          <TextField
            label="LTHR (bpm)"
            type="number"
            fullWidth
            value={lthrInput}
            onChange={(e) => setLthrInput(e.target.value)}
            slotProps={{ htmlInput: PROFILE_LIMITS.lthrBpm }}
            helperText={t('dialogs.lthrHelper')}
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setLthrDialogOpen(false)}>{tc('common.cancel')}</Button>
          <Button
            variant="contained"
            disabled={updateProfile.isPending}
            onClick={() => {
              const val = parseInt(lthrInput, 10);
              if (val >= PROFILE_LIMITS.lthrBpm.min && val <= PROFILE_LIMITS.lthrBpm.max) {
                updateProfile.mutate(
                  { lthrBpm: val },
                  { onSuccess: () => setLthrDialogOpen(false) },
                );
              }
            }}
          >
            {updateProfile.isPending ? <CircularProgress size={18} /> : t('dialogs.save')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={hrMaxDialogOpen} onClose={() => setHrMaxDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{t('dialogs.editHrMax')}</DialogTitle>
        <DialogContent>
          <TextField
            label="HRmax (bpm)"
            type="number"
            fullWidth
            value={hrMaxInput}
            onChange={(e) => setHrMaxInput(e.target.value)}
            slotProps={{ htmlInput: PROFILE_LIMITS.maxHrBpm }}
            helperText={t('dialogs.hrMaxHelper')}
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setHrMaxDialogOpen(false)}>{tc('common.cancel')}</Button>
          <Button
            variant="contained"
            disabled={updateProfile.isPending}
            onClick={() => {
              const val = parseInt(hrMaxInput, 10);
              if (val >= PROFILE_LIMITS.maxHrBpm.min && val <= PROFILE_LIMITS.maxHrBpm.max) {
                updateProfile.mutate(
                  { maxHrBpm: val },
                  { onSuccess: () => setHrMaxDialogOpen(false) },
                );
              }
            }}
          >
            {updateProfile.isPending ? <CircularProgress size={18} /> : t('dialogs.save')}
          </Button>
        </DialogActions>
      </Dialog>
      </Box>
    </Page>
  );
}
