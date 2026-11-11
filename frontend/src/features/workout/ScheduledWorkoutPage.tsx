import DownloadIcon from '@mui/icons-material/Download';
import InsertDriveFileOutlinedIcon from '@mui/icons-material/InsertDriveFileOutlined';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import WatchOutlinedIcon from '@mui/icons-material/WatchOutlined';
import { Alert, Box, Button, Divider, Stack, Typography } from '@mui/material';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';

import PwaCapabilityBanner from '@/components/PwaCapabilityBanner';
import { toProfileSegments } from '@/components/training/workoutChartUtils';
import { EmptyValue, ErrorState, LoadingState, Metric, Page, PowerProfileThumb, StatusList, StatusPill, StatusRow } from '@/ui';

import { workoutMessages } from './messages';
import { deliveryCapabilities, getActiveExecution, getScheduledWorkout, scheduledExportUrl, startExecution } from './workoutApi';

export default function ScheduledWorkoutPage() {
  const t = workoutMessages.useT();
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const workout = useQuery({ queryKey: ['scheduled-workout', id], queryFn: () => getScheduledWorkout(id), enabled: !!id });
  const active = useQuery({ queryKey: ['active-workout-execution'], queryFn: getActiveExecution });
  const capabilities = useQuery({ queryKey: ['workout-delivery-capabilities'], queryFn: deliveryCapabilities });
  const start = useMutation({
    mutationFn: async () => {
      const keyStorage = `workout-start-key:${id}`;
      const key = localStorage.getItem(keyStorage) ?? (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}`);
      localStorage.setItem(keyStorage, key);
      return startExecution(id, key);
    },
    onSuccess: execution => navigate(`/workout/${execution.id}`),
    onError: () => void active.refetch(),
  });

  if (workout.isLoading) return <LoadingState message={t('scheduled.loading')} />;
  if (workout.isError || !workout.data) {
    return <ErrorState title={t('scheduled.loadErrorTitle')} message={t('scheduled.loadErrorMessage')} onRetry={() => void workout.refetch()} />;
  }
  const plan = workout.data;
  const activeExecution = active.data;
  const canResume = activeExecution?.scheduledWorkoutId === plan.id
    && (activeExecution.status === 'RUNNING' || activeExecution.status === 'PAUSED');
  const anotherActive = activeExecution && activeExecution.scheduledWorkoutId !== plan.id;
  const garmin = capabilities.data?.find(capability => capability.method === 'GARMIN');
  const title = plan.workoutTemplateName ?? plan.plannedDescription ?? t('scheduled.untitled');
  const profile = toProfileSegments(plan.workoutStepsSnapshot ?? []);
  const noData = <EmptyValue label={t('scheduled.noValue')} />;

  return (
    <Page
      eyebrow={t('scheduled.eyebrow')}
      title={title}
      subtitle={t('scheduled.subtitle', { date: plan.date, revision: plan.workoutTemplateRevision ?? 'legacy' })}
      maxWidth={1100}
    >
      <PwaCapabilityBanner />
      {!!start.isError && <Alert severity="error" sx={{ mb: 2 }}>{t('scheduled.startError')}</Alert>}
      {!!anotherActive && <Alert severity="info" sx={{ mb: 2 }}>{t('scheduled.anotherActive')}</Alert>}
      <Stack spacing={4}>
        <Stack direction={{ xs: 'column', md: 'row' }} useFlexGap divider={<Divider orientation="vertical" flexItem />}
          sx={{ gap: { xs: 2.5, md: 4 }, alignItems: { md: 'center' } }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            {plan.plannedDescription && plan.plannedDescription !== title
              ? <Typography variant="body1">{plan.plannedDescription}</Typography>
              : null}
            <Button
              variant="contained"
              size="large"
              startIcon={canResume ? <RestartAltIcon /> : <PlayArrowIcon />}
              disabled={Boolean(anotherActive) || start.isPending}
              onClick={() => canResume ? navigate(`/workout/${activeExecution.id}`) : start.mutate()}
              sx={{ minHeight: 48, mt: 2 }}
            >
              {canResume ? t('scheduled.resume') : t('scheduled.start')}
            </Button>
          </Box>
          <Stack direction="row" useFlexGap sx={{ gap: { xs: 3, sm: 4 }, flexWrap: 'wrap' }}>
            <Metric variant="stat" size="lg" label={t('scheduled.time')} value={plan.plannedDurationMin ?? noData} unit={plan.plannedDurationMin != null ? 'min' : undefined} />
            <Metric variant="stat" size="lg" label={t('scheduled.ftpAtExecution')} value={plan.ftpWatts ?? noData} unit={plan.ftpWatts ? 'W' : undefined} hint={t('scheduled.ftpHint')} />
            <Metric variant="stat" size="lg" label="TSS" value={plan.plannedTss ?? noData} />
          </Stack>
        </Stack>

        {profile.length > 0 ? (
          <Box>
            <PowerProfileThumb segments={profile} height={120} ariaLabel={t('scheduled.profileAriaLabel', { name: title, minutes: plan.plannedDurationMin ?? '—' })} />
            <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 1 }}>{t('scheduled.immutableSnapshot')}</Typography>
          </Box>
        ) : null}

        <StatusList ariaLabel={t('scheduled.deliveryTitle')}>
          <StatusRow icon={<InsertDriveFileOutlinedIcon />} label={t('scheduled.filesLabel')} description={t('scheduled.filesHint')}>
            <Stack direction="row" spacing={1}>
              <Button component="a" href={scheduledExportUrl(plan.id, 'fit')} startIcon={<DownloadIcon />}>{t('scheduled.downloadFit')}</Button>
              <Button component="a" href={scheduledExportUrl(plan.id, 'zwo')} startIcon={<DownloadIcon />}>{t('scheduled.downloadZwo')}</Button>
            </Stack>
          </StatusRow>
          <StatusRow icon={<WatchOutlinedIcon />} label="Garmin Training API" description={garmin?.reason ?? t('scheduled.garminChecking')}>
            {garmin ? (
              <StatusPill size="sm" variant="outline" tone={garmin.status === 'AVAILABLE' ? 'success' : 'neutral'}
                label={garmin.status === 'AVAILABLE' ? t('scheduled.garminAvailable') : t('scheduled.garminUnavailable')} />
            ) : null}
          </StatusRow>
        </StatusList>
      </Stack>
    </Page>
  );
}
