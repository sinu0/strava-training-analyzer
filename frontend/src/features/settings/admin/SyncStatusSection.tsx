import CalculateIcon from '@mui/icons-material/CalculateOutlined';
import CloudSyncIcon from '@mui/icons-material/CloudSyncOutlined';
import ImageIcon from '@mui/icons-material/ImageOutlined';
import RouteIcon from '@mui/icons-material/RouteOutlined';
import TimerIcon from '@mui/icons-material/TimerOutlined';
import { Box, Button, CircularProgress, Divider, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';

import NumberField from '@/components/common/NumberField';
import { isJobActive, type JobModel } from '@/features/data/dataJobsModel';
import JobStatus from '@/features/data/JobStatus';
import type { ImportMode, ProcessingJob } from '@/features/data/useDataJobs';
import { formatTimestamp, StatusChip } from '@/features/settings/admin/adminUtils';
import { adminMessages } from '@/features/settings/admin/messages';
import type { NewActivitiesCheck, SyncStatus } from '@/types/admin';
import { SettingsSection, ActionRow, SettingsStack, Metric, StatusList, StatusPill, StatusRow } from '@/ui';

export interface SyncStatusSectionProps {
  syncStatus: SyncStatus | undefined;
  syncLoading: boolean;
  /** Strava's last answer about new activities; undefined until it is known. */
  check?: NewActivitiesCheck;
  isRateLimited: boolean;
  rateLimitCountdown: string;
  /** A job or sync is running, or a job waits for its automatic retry: nothing can be started. */
  busy: boolean;
  /** `busy`, or Strava's rate limit has not reset yet. */
  importDisabled: boolean;
  errorMessage: string | null;
  /** The job started here, otherwise the latest one (polled by the parent). */
  job?: ProcessingJob;
  jobModel: JobModel;
  /** The scheduled automatic retry, formatted for display. */
  retryTime: string | null;
  /** Undefined until the configuration has loaded. */
  autoSyncIntervalMinutes: number | undefined;
  updateAutoSyncPending: boolean;
  onImport: (mode: ImportMode) => void;
  onRecalculate: () => void;
  onUpdateAutoSyncInterval: (minutes: number) => void;
}

/** Sync hero (status, last run, counts) with one primary "sync recent", then import / recalculation rows and auto-sync. */
export default function SyncStatusSection({
  syncStatus,
  syncLoading,
  check,
  isRateLimited,
  rateLimitCountdown,
  busy,
  importDisabled,
  errorMessage,
  job,
  jobModel,
  retryTime,
  autoSyncIntervalMinutes,
  updateAutoSyncPending,
  onImport,
  onRecalculate,
  onUpdateAutoSyncInterval,
}: SyncStatusSectionProps) {
  const t = adminMessages.useT();
  /** null = untouched, so the field follows the stored interval. */
  const [intervalEdit, setIntervalEdit] = useState<string | null>(null);
  const intervalInput = intervalEdit ?? autoSyncIntervalMinutes?.toString() ?? '';
  const intervalDisabled = updateAutoSyncPending || autoSyncIntervalMinutes === undefined;
  const run = t('syncStatus.actions.run');
  const runningJob = isJobActive(job) ? job : undefined;

  return (
    <>
      <SettingsStack>
        <Box>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 2, flexWrap: 'wrap', rowGap: 1 }}>
            <Typography variant="body2" color="text.secondary">
              {`${t('syncStatus.lastSync')} · ${formatTimestamp(syncStatus?.lastSyncAt ?? null)}`}
            </Typography>
            {syncLoading ? <CircularProgress size={16} /> : <StatusChip status={syncStatus?.status ?? 'idle'} />}
          </Stack>
          {check?.failure || check?.checkedAt ? (
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              {check.failure
                ? t(check.failure === 'RATE_LIMITED' ? 'syncStatus.check.rateLimited' : 'syncStatus.check.unavailable')
                : t(check.hasNew ? 'syncStatus.check.found' : 'syncStatus.check.none', { time: formatTimestamp(check.checkedAt ?? null), count: check.count })}
            </Typography>
          ) : null}
          <Stack direction="row" useFlexGap divider={<Divider orientation="vertical" flexItem />} sx={{ flexWrap: 'wrap', gap: { xs: 2.5, md: 4 } }}>
            <Metric variant="hero" size="xl" label={t('syncStatus.imported')} value={syncStatus?.imported ?? 0} />
            <Metric variant="hero" size="xl" label={t('syncStatus.skipped')} value={syncStatus?.skipped ?? 0} />
            {!!syncStatus?.failed && <Metric variant="hero" size="xl" label={t('syncStatus.failed')} value={syncStatus.failed} />}
          </Stack>
          {!!isRateLimited && (
            <Box sx={{ mt: 2 }}>
              <StatusList ariaLabel={t('syncStatus.rateLimitedTitle')}>
                <StatusRow
                  icon={<TimerIcon />}
                  label={t('syncStatus.rateLimitedTitle')}
                  description={rateLimitCountdown
                    ? t('syncStatus.rateLimitCountdown', { countdown: rateLimitCountdown })
                    : t('syncStatus.rateLimitExpired')}
                >
                  <StatusPill label={t('utils.status.rateLimited')} tone="warning" variant="outline" size="sm" />
                </StatusRow>
              </StatusList>
            </Box>
          )}
          <Stack direction="row" spacing={2} sx={{ mt: 2.5, alignItems: 'center', flexWrap: 'wrap' }}>
            <Button
              variant="contained"
              startIcon={runningJob?.mode === 'RECENT' ? <CircularProgress size={16} color="inherit" /> : <CloudSyncIcon />}
              onClick={() => onImport('RECENT')}
              disabled={importDisabled}
            >
              {t('syncStatus.syncRecent')}
            </Button>
            {!!errorMessage && (
              <Typography role="alert" variant="body2" color="error.main">{errorMessage}</Typography>
            )}
          </Stack>
        </Box>

        {job ? (
          <Box>
            <JobStatus job={job} model={jobModel} retryTime={retryTime} />
            <Button component={RouterLink} to="/data" size="small" sx={{ mt: 1 }}>{t('syncStatus.openJobs')}</Button>
          </Box>
        ) : null}

        <SettingsSection title={t('syncStatus.actions.importTitle')} description={t('syncStatus.actions.importDescription')}>
          <StatusList ariaLabel={t('syncStatus.actions.importTitle')}>
            <ActionRow icon={<CloudSyncIcon />}
              label={isRateLimited && !rateLimitCountdown ? t('syncStatus.syncContinue') : t('syncStatus.syncFull')}
              description={t('syncStatus.actions.hints.syncFull')} actionLabel={run}
              onClick={() => onImport('FULL')} disabled={importDisabled} pending={runningJob?.mode === 'FULL'} />
            <ActionRow icon={<ImageIcon />} label={t('syncStatus.syncPhotos')} description={t('syncStatus.actions.hints.syncPhotos')}
              actionLabel={run} onClick={() => onImport('PHOTOS')} disabled={importDisabled} pending={runningJob?.mode === 'PHOTOS'} />
            <ActionRow icon={<RouteIcon />} label={t('syncStatus.resyncStreams')} description={t('syncStatus.actions.hints.resyncStreams')}
              actionLabel={run} onClick={() => onImport('STREAMS')} disabled={importDisabled} pending={runningJob?.mode === 'STREAMS'} />
          </StatusList>
        </SettingsSection>

        <SettingsSection title={t('syncStatus.actions.recalcTitle')} description={t('syncStatus.actions.recalcDescription')}>
          <StatusList ariaLabel={t('syncStatus.actions.recalcTitle')}>
            <ActionRow icon={<CalculateIcon />} label={t('syncStatus.recalculateAll')} description={t('syncStatus.actions.hints.recalculateAll')}
              actionLabel={run} onClick={onRecalculate} disabled={busy} pending={runningJob?.jobType === 'RECALCULATION'} />
          </StatusList>
        </SettingsSection>

        <SettingsSection title={t('syncStatus.autoSync.title')} description={t('syncStatus.autoSync.description')}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <NumberField
              size="small"
              value={intervalInput === '' ? null : Number(intervalInput)}
              onChange={(value) => setIntervalEdit(value == null ? '' : String(value))}
              min={1}
              max={1440}
              disabled={intervalDisabled}
              slotProps={{
                htmlInput: { 'aria-label': t('syncStatus.autoSync.intervalLabel'), style: { textAlign: 'center', width: 64 } },
              }}
            />
            <Typography variant="body2" color="text.secondary">{t('syncStatus.autoSync.unit')}</Typography>
            <Button
              variant="outlined"
              size="small"
              disabled={intervalDisabled || intervalInput === ''}
              onClick={() => {
                const v = parseInt(intervalInput, 10);
                if (v >= 1 && v <= 1440) {
                  onUpdateAutoSyncInterval(v);
                }
              }}
            >
              {updateAutoSyncPending ? t('syncStatus.autoSync.saving') : t('syncStatus.autoSync.save')}
            </Button>
          </Stack>
        </SettingsSection>
      </SettingsStack>
    </>
  );
}
