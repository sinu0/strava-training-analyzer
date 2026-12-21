import { useEffect } from 'react';

import FormModelSection from '@/features/form/FormModelCard';
import { getLocale } from '@/i18n';
import { Page } from '@/ui';
import { formatDateTime } from '@/utils/formatters';

import { buildJobModel } from './dataJobsModel';
import DataJobsView from './DataJobsView';
import {
  useCreateImportJob,
  useCreateRecalculationJob,
  useDataQualitySummary,
  useRetryJob,
  useTrackedJob,
} from './useDataJobs';

/** Adapter of `/data`: quality, job hooks and mutations in, `DataJobsView` props out (`buildJobModel`). */
export default function DataJobsPage() {
  const quality = useDataQualitySummary();
  const refetchQuality = quality.refetch;
  const { job, follow } = useTrackedJob();
  const importJob = useCreateImportJob();
  const recalculation = useCreateRecalculationJob();
  const retry = useRetryJob();

  const model = buildJobModel(job, {
    pending: importJob.isPending || recalculation.isPending || retry.isPending, retryPending: retry.isPending, now: Date.now(),
  });
  const locale = getLocale();

  useEffect(() => {
    if (job?.status === 'RETRYABLE' || job?.status === 'COMPLETED') {
      void refetchQuality();
    }
  }, [job?.status, job?.updatedAt, refetchQuality]);

  return (
    <Page maxWidth={1080}>
      <DataJobsView
        quality={{ status: quality.isLoading ? 'loading' : quality.isError ? 'error' : 'ready', data: quality.data, onRetry: () => void quality.refetch() }}
        format={(value) => value.toLocaleString(locale)}
        job={job}
        model={model}
        retryTime={model.retryAt ? formatDateTime(model.retryAt) : null}
        onImport={(mode) => importJob.mutate(mode, { onSuccess: follow })}
        onRecalculate={() => recalculation.mutate(undefined, { onSuccess: follow })}
        onRetry={() => { if (job) retry.mutate(job.id, { onSuccess: follow }); }}
        formModel={<FormModelSection />}
      />
    </Page>
  );
}
