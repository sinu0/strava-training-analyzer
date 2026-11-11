import type { DataQualitySummary, ProcessingJob } from '@/features/data/useDataJobs';
import { formQueryKeys } from '@/features/form/useForm';
import { formModel } from '@/storybook/fixtures/form';

/** Demo data for Data & jobs (`features/data/useDataJobs.ts`). */
export const dataQualitySummary: DataQualitySummary = {
  totalActivities: 1284,
  assessedActivities: 1271,
  available: 1102,
  partial: 141,
  unknown: 28,
  unassessed: 13,
  measuredPowerActivities: 968,
  estimatedPowerActivities: 247,
  unknownPowerProvenanceActivities: 69,
};

export const emptyDataQualitySummary: DataQualitySummary = {
  totalActivities: 0, assessedActivities: 0, available: 0, partial: 0, unknown: 0, unassessed: 0,
  measuredPowerActivities: 0, estimatedPowerActivities: 0, unknownPowerProvenanceActivities: 0,
};

export const completedImportJob: ProcessingJob = {
  id: 'job-import-42',
  jobType: 'IMPORT',
  mode: 'RECENT',
  stage: 'COMPLETE',
  status: 'COMPLETED',
  attempt: 1,
  createdAt: '2026-11-11T06:00:00Z',
  startedAt: '2026-11-11T06:00:02Z',
  completedAt: '2026-11-11T06:01:47Z',
  updatedAt: '2026-11-11T06:01:47Z',
};

export const retryableImportJob: ProcessingJob = {
  ...completedImportJob,
  stage: 'FETCH_DETAIL',
  status: 'RETRYABLE',
  attempt: 2,
  errorMessage: 'Strava rate limit reached (100 requests / 15 min)',
  completedAt: null,
  retryAt: '2099-01-01T00:00:00Z',
};

export const failedImportJob: ProcessingJob = {
  ...completedImportJob, stage: 'STORE_ACTIVITY', status: 'FAILED', errorMessage: 'Activity 1234567 has no streams', completedAt: null,
};

export const latestJobKey = ['v2', 'jobs', 'latest'] as const;
export const dataQualityKey = ['v2', 'data-quality', 'summary'] as const;

/** Every query `/data` fires: quality summary, latest job and the form-model card. */
export const dataJobsQueries = (job: ProcessingJob | null = completedImportJob): Array<[readonly unknown[], unknown]> => [
  [dataQualityKey, dataQualitySummary],
  [latestJobKey, job],
  [formQueryKeys.model, formModel],
];
