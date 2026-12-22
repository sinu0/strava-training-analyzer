import { buildJobModel } from '@/features/data/dataJobsModel';
import { useCreateImportJob, useCreateRecalculationJob, useTrackedJob } from '@/features/data/useDataJobs';
import BackgroundJobsInfo from '@/features/settings/admin/BackgroundJobsInfo';
import { adminMessages } from '@/features/settings/admin/messages';
import SyncStatusSection from '@/features/settings/admin/SyncStatusSection';
import { useStravaConfig } from '@/features/settings/useStravaConfig';
import { useAutoSyncConfig, useCheckNewActivities, useSyncStatus, useUpdateAutoSyncConfig } from '@/features/settings/useSync';
import { useCountdown } from '@/hooks/useCountdown';
import { SettingsStack } from '@/ui';
import { getApiErrorMessage } from '@/utils/errorHandling';
import { formatDateTime } from '@/utils/formatters';

export default function SyncTab() {
  const t = adminMessages.useT();
  const { data: syncStatus, isLoading: syncLoading } = useSyncStatus();
  const { data: strava } = useStravaConfig();
  const { data: check } = useCheckNewActivities(Boolean(strava?.clientId && strava.hasClientSecret));
  const { job, follow } = useTrackedJob();
  // The import endpoint returns the already unfinished job instead of a 409, so a double click just follows that job.
  const importJob = useCreateImportJob();
  const recalculation = useCreateRecalculationJob();
  const { data: autoSyncConfig } = useAutoSyncConfig();
  const updateAutoSyncConfig = useUpdateAutoSyncConfig();

  const jobModel = buildJobModel(job, {
    pending: importJob.isPending || recalculation.isPending, retryPending: false, now: Date.now(),
  });
  const busy = jobModel.busy || syncStatus?.status === 'in_progress';
  const isRateLimited = syncStatus?.status === 'rate_limited';
  const rateLimitCountdown = useCountdown(isRateLimited ? syncStatus?.rateLimitResetsAt : null);
  const failedStart = [importJob, recalculation].find((mutation) => mutation.isError);

  return (
    <SettingsStack>
      <SyncStatusSection
        syncStatus={syncStatus} syncLoading={syncLoading} check={check}
        isRateLimited={isRateLimited} rateLimitCountdown={rateLimitCountdown.label}
        busy={busy} importDisabled={busy || (isRateLimited && rateLimitCountdown.isActive)}
        errorMessage={failedStart ? getApiErrorMessage(failedStart.error, t('page.syncErrorGeneric')) : null}
        job={job} jobModel={jobModel}
        retryTime={jobModel.retryAt ? formatDateTime(jobModel.retryAt) : null}
        autoSyncIntervalMinutes={autoSyncConfig?.intervalMinutes}
        updateAutoSyncPending={updateAutoSyncConfig.isPending}
        onImport={(mode) => importJob.mutate(mode, { onSuccess: follow })}
        onRecalculate={() => recalculation.mutate(undefined, { onSuccess: follow })}
        onUpdateAutoSyncInterval={(minutes) => updateAutoSyncConfig.mutate(minutes)}
      />
      <BackgroundJobsInfo />
    </SettingsStack>
  );
}
