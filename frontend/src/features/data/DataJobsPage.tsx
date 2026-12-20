import { useEffect, useState } from 'react';

import FormModelSection from '@/features/form/FormModelCard';
import { getLocale } from '@/i18n';
import { Page } from '@/ui';

import { buildJobModel } from './dataJobsModel';
import DataJobsView, { type ImportMode } from './DataJobsView';
import {
  useCreateImportJob,
  useCreateRecalculationJob,
  useDataQualitySummary,
  useLatestProcessingJob,
  useProcessingJob,
  useRetryJob,
} from './useDataJobs';

/** Adapter of `/data`: quality, job hooks and mutations in, `DataJobsView` props out (`buildJobModel`). */
export default function DataJobsPage() {
  const quality = useDataQualitySummary();
  const refetchQuality = quality.refetch;
  const [jobId, setJobId] = useState<string>();
  const job = useProcessingJob(jobId);
  const latestJob = useLatestProcessingJob();
  const importJob = useCreateImportJob();
  const recalculation = useCreateRecalculationJob();
  const retry = useRetryJob();

  const activeJob = jobId ? job.data : latestJob.data ?? undefined;
  const model = buildJobModel(activeJob, {
    pending: importJob.isPending || recalculation.isPending || retry.isPending, retryPending: retry.isPending, now: Date.now(),
  });
  const locale = getLocale();

  useEffect(() => {
    if (activeJob?.status === 'RETRYABLE' || activeJob?.status === 'COMPLETED') {
      void refetchQuality();
    }
  }, [activeJob?.status, activeJob?.updatedAt, refetchQuality]);

  return (
    <Page maxWidth={1080}>
      <DataJobsView
        quality={{ status: quality.isLoading ? 'loading' : quality.isError ? 'error' : 'ready', data: quality.data, onRetry: () => void quality.refetch() }}
        format={(value) => value.toLocaleString(locale)}
        job={activeJob}
        model={model}
        retryTime={model.retryAt ? new Date(model.retryAt).toLocaleString(locale) : null}
        onImport={(mode: ImportMode) => importJob.mutate(mode, { onSuccess: (created) => setJobId(created.id) })}
        onRecalculate={() => recalculation.mutate(undefined, { onSuccess: (created) => setJobId(created.id) })}
        onRetry={() => { if (activeJob) retry.mutate(activeJob.id, { onSuccess: (updated) => setJobId(updated.id) }); }}
        formModel={<FormModelSection />}
      />
    </Page>
  );
}
