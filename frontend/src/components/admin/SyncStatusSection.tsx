import CalculateIcon from '@mui/icons-material/CalculateOutlined';
import CloudSyncIcon from '@mui/icons-material/CloudSyncOutlined';
import DeleteIcon from '@mui/icons-material/DeleteOutlined';
import ImageIcon from '@mui/icons-material/ImageOutlined';
import RouteIcon from '@mui/icons-material/RouteOutlined';
import TimerIcon from '@mui/icons-material/TimerOutlined';
import { Box, Button, CircularProgress, Divider, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';

import { formatTimestamp, StatusChip } from '@/components/admin/adminUtils';
import { adminMessages } from '@/components/admin/messages';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import SettingsSection, { ActionRow, SettingsStack } from '@/components/settings/SettingsSection';
import { Metric, StatusList, StatusPill, StatusRow } from '@/ui';

export interface SyncStatus {
  status: string;
  timestamp: string | null;
  lastSyncAt?: string | null;
  imported: number;
  skipped: number;
  rateLimitResetsAt?: string | null;
}

export interface SyncStatusSectionProps {
  syncStatus: SyncStatus | undefined;
  syncLoading: boolean;
  isSyncing: boolean;
  isRateLimited: boolean;
  rateLimitCountdown: string;
  syncDisabled: boolean;
  syncErrorMessage: string | null;
  syncPhotosPending: boolean;
  resyncStreamsPending: boolean;
  clearSyncDataPending: boolean;
  recalculateMetricsPending: boolean;
  recalculateActivityMetricsPending: boolean;
  autoSyncIntervalMinutes: number | undefined;
  updateAutoSyncPending: boolean;
  onSyncRecent: () => void;
  onSyncFull: () => void;
  onSyncPhotos: () => void;
  onResyncStreams: () => void;
  onClearSyncData: () => void;
  onRecalculateMetrics: () => void;
  onRecalculateActivityMetrics: () => void;
  onUpdateAutoSyncInterval: (minutes: number) => void;
}

/** Sync hero (status, last run, counts) with one primary "sync recent", then import / recalculation rows and auto-sync. */
export default function SyncStatusSection({
  syncStatus,
  syncLoading,
  isSyncing,
  isRateLimited,
  rateLimitCountdown,
  syncDisabled,
  syncErrorMessage,
  syncPhotosPending,
  resyncStreamsPending,
  clearSyncDataPending,
  recalculateMetricsPending,
  recalculateActivityMetricsPending,
  autoSyncIntervalMinutes,
  updateAutoSyncPending,
  onSyncRecent,
  onSyncFull,
  onSyncPhotos,
  onResyncStreams,
  onClearSyncData,
  onRecalculateMetrics,
  onRecalculateActivityMetrics,
  onUpdateAutoSyncInterval,
}: SyncStatusSectionProps) {
  const t = adminMessages.useT();
  const [clearDialogOpen, setClearDialogOpen] = useState(false);
  const [intervalInput, setIntervalInput] = useState(String(autoSyncIntervalMinutes ?? 30));
  const run = t('syncStatus.actions.run');

  const handleConfirmClear = () => {
    onClearSyncData();
    setClearDialogOpen(false);
  };

  return (
    <>
      <SettingsStack>
        <Box>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 2, flexWrap: 'wrap', rowGap: 1 }}>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {`${t('syncStatus.lastSync')} · ${formatTimestamp(syncStatus?.lastSyncAt ?? syncStatus?.timestamp ?? null)}`}
            </Typography>
            {syncLoading ? <CircularProgress size={16} /> : <StatusChip status={syncStatus?.status ?? 'idle'} />}
          </Stack>
          <Stack direction="row" useFlexGap divider={<Divider orientation="vertical" flexItem />} sx={{ flexWrap: 'wrap', gap: { xs: 2.5, md: 4 } }}>
            <Metric variant="hero" size="xl" label={t('syncStatus.imported')} value={syncStatus?.imported ?? 0} />
            <Metric variant="hero" size="xl" label={t('syncStatus.skipped')} value={syncStatus?.skipped ?? 0} />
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
              startIcon={isSyncing ? <CircularProgress size={16} color="inherit" /> : <CloudSyncIcon />}
              onClick={onSyncRecent}
              disabled={syncDisabled}
            >
              {t('syncStatus.syncRecent')}
            </Button>
            {!!syncErrorMessage && (
              <Typography role="alert" variant="body2" sx={{ color: 'error.main' }}>{syncErrorMessage}</Typography>
            )}
          </Stack>
        </Box>

        <SettingsSection title={t('syncStatus.actions.importTitle')} description={t('syncStatus.actions.importDescription')}>
          <StatusList ariaLabel={t('syncStatus.actions.importTitle')}>
            <ActionRow icon={<CloudSyncIcon />}
              label={isRateLimited && !rateLimitCountdown ? t('syncStatus.syncContinue') : t('syncStatus.syncFull')}
              description={t('syncStatus.actions.hints.syncFull')} actionLabel={run}
              onClick={onSyncFull} disabled={syncDisabled} pending={isSyncing} />
            <ActionRow icon={<ImageIcon />} label={t('syncStatus.syncPhotos')} description={t('syncStatus.actions.hints.syncPhotos')}
              actionLabel={run} onClick={onSyncPhotos} disabled={syncDisabled} pending={syncPhotosPending} />
            <ActionRow icon={<RouteIcon />} label={t('syncStatus.resyncStreams')} description={t('syncStatus.actions.hints.resyncStreams')}
              actionLabel={run} onClick={onResyncStreams} disabled={syncDisabled} pending={resyncStreamsPending} />
            <ActionRow icon={<DeleteIcon />} label={t('syncStatus.clearData')} description={t('syncStatus.actions.hints.clearData')}
              actionLabel={t('syncStatus.actions.clear')} destructive onClick={() => setClearDialogOpen(true)}
              disabled={syncDisabled} pending={clearSyncDataPending} />
          </StatusList>
        </SettingsSection>

        <SettingsSection title={t('syncStatus.actions.recalcTitle')} description={t('syncStatus.actions.recalcDescription')}>
          <StatusList ariaLabel={t('syncStatus.actions.recalcTitle')}>
            <ActionRow icon={<CalculateIcon />} label={t('syncStatus.recalculateMetrics')} description={t('syncStatus.actions.hints.recalculateMetrics')}
              actionLabel={run} onClick={onRecalculateMetrics} pending={recalculateMetricsPending} />
            <ActionRow icon={<CalculateIcon />} label={t('syncStatus.recalculateActivityMetrics')}
              description={t('syncStatus.actions.hints.recalculateActivityMetrics')}
              actionLabel={run} onClick={onRecalculateActivityMetrics} pending={recalculateActivityMetricsPending} />
          </StatusList>
        </SettingsSection>

        <SettingsSection title={t('syncStatus.autoSync.title')} description={t('syncStatus.autoSync.description')}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <TextField
              size="small"
              type="number"
              value={intervalInput}
              onChange={(e) => setIntervalInput(e.target.value)}
              disabled={updateAutoSyncPending}
              slotProps={{
                htmlInput: { min: 1, max: 1440, 'aria-label': t('syncStatus.autoSync.intervalLabel'), style: { textAlign: 'center', width: 64 } },
              }}
            />
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('syncStatus.autoSync.unit')}</Typography>
            <Button
              variant="outlined"
              size="small"
              disabled={updateAutoSyncPending}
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

      <ConfirmDialog
        open={clearDialogOpen}
        title={t('syncStatus.clearDialog.title')}
        message={t('syncStatus.clearDialog.message')}
        confirmLabel={t('syncStatus.clearDialog.confirm')}
        onConfirm={handleConfirmClear}
        onClose={() => setClearDialogOpen(false)}
      />
    </>
  );
}
