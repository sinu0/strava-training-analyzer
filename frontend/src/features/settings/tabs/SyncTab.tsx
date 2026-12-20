import { useState } from 'react';

import { SettingsStack } from '@/components/settings/SettingsSection';
import { useCreateImportJob, useCreateRecalculationJob, useProcessingJob } from '@/features/data/useDataJobs';
import BackgroundJobsInfo from '@/features/settings/admin/BackgroundJobsInfo';
import { adminMessages } from '@/features/settings/admin/messages';
import SyncStatusSection from '@/features/settings/admin/SyncStatusSection';
import { useAutoSyncConfig, useResyncStreams, useSyncActivityPhotos, useSyncStatus, useUpdateAutoSyncConfig } from '@/features/settings/useSync';
import { useCountdown } from '@/hooks/useCountdown';
import { getApiErrorMessage } from '@/utils/errorHandling';

interface MutationWithError {
  isError?: boolean;
  error?: unknown;
}

function mutationError(mutation: MutationWithError, fallback: string): string | null {
  return mutation.isError ? getApiErrorMessage(mutation.error, fallback) : null;
}

export default function SyncTab() {
  const t = adminMessages.useT();
  const { data: syncStatus, isLoading: syncLoading } = useSyncStatus();
  // Both create endpoints return the already unfinished job instead of a 409, so a double click just follows that job.
  const syncFull = useCreateImportJob();
  const syncRecent = useCreateImportJob();
  const recalculate = useCreateRecalculationJob();
  const [jobId, setJobId] = useState<string>();
  const job = useProcessingJob(jobId).data;
  const follow = { onSuccess: (created: { id: string }) => setJobId(created.id) };
  const syncPhotos = useSyncActivityPhotos();
  const resyncStreams = useResyncStreams();
  const { data: autoSyncConfig } = useAutoSyncConfig();
  const updateAutoSyncConfig = useUpdateAutoSyncConfig();

  const isSyncing = syncStatus?.status === 'in_progress' || syncFull.isPending || syncRecent.isPending
    || job?.status === 'QUEUED' || job?.status === 'RUNNING' || syncPhotos.isPending || resyncStreams.isPending;
  const isRateLimited = syncStatus?.status === 'rate_limited';
  const rateLimitCountdown = useCountdown(isRateLimited ? syncStatus?.rateLimitResetsAt : null);
  const syncDisabled = isSyncing || (isRateLimited && rateLimitCountdown.isActive);
  const syncErrorMessage =
    mutationError(syncRecent, t('page.syncErrorGeneric'))
    ?? mutationError(syncPhotos, t('page.syncErrorPhotos'))
    ?? mutationError(syncFull, t('page.syncErrorGeneric'))
    ?? mutationError(recalculate, t('page.syncErrorGeneric'));

  return (
    <SettingsStack>
      <SyncStatusSection
        syncStatus={syncStatus} syncLoading={syncLoading} isSyncing={isSyncing}
        isRateLimited={isRateLimited} rateLimitCountdown={rateLimitCountdown.label}
        syncDisabled={syncDisabled} syncErrorMessage={syncErrorMessage}
        syncPhotosPending={syncPhotos.isPending} resyncStreamsPending={resyncStreams.isPending}
        recalculatePending={recalculate.isPending} job={job}
        autoSyncIntervalMinutes={autoSyncConfig?.intervalMinutes}
        updateAutoSyncPending={updateAutoSyncConfig.isPending}
        onSyncRecent={() => syncRecent.mutate('RECENT', follow)} onSyncFull={() => syncFull.mutate('FULL', follow)}
        onSyncPhotos={() => syncPhotos.mutate()} onResyncStreams={() => resyncStreams.mutate()}
        onRecalculate={() => recalculate.mutate(undefined, follow)}
        onUpdateAutoSyncInterval={(minutes) => updateAutoSyncConfig.mutate(minutes)}
      />
      <BackgroundJobsInfo />
    </SettingsStack>
  );
}
