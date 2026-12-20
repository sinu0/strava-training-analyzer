import type { Tone } from '@/ui';

import type { ProcessingJob } from './useDataJobs';

const IMPORT_STAGES = ['FETCH_SUMMARY', 'FETCH_DETAIL', 'REFRESH_PROVENANCE', 'STORE_ACTIVITY', 'CALCULATE_METRICS', 'UPDATE_DAILY', 'DERIVE_INSIGHTS', 'COMPLETE'];
const FORM_MODEL_STAGES = ['QUEUED', 'ASSESS_QUALITY', 'BUILD_FEATURES', 'TRAIN_SCORE', 'PERSIST', 'HR_MODEL', 'COMPLETE'];

export interface JobModel {
  /** Stage bar 4–100 %, null when there is nothing to show (no job or completed). */
  progress: number | null;
  tone: Tone;
  /** Every action is disabled: a job is queued, running or scheduled to resume, or a request is in flight. */
  busy: boolean;
  /** Manual retry button shown (failed or retryable import); disabled while the automatic retry is still ahead. */
  retry: { disabled: boolean } | null;
  /** ISO time of the scheduled automatic retry. */
  retryAt: string | null;
}

/** Derived state of the latest job on `/data`; `pending` = a create/retry request is in flight, `retryPending` = the retry itself. */
export function buildJobModel(job: ProcessingJob | undefined, { pending, retryPending, now }: { pending: boolean; retryPending: boolean; now: number }): JobModel {
  const stages = job?.jobType === 'FORM_MODEL' ? FORM_MODEL_STAGES : IMPORT_STAGES;
  const retryAt = job?.status === 'RETRYABLE' && job.retryAt ? job.retryAt : null;
  const waitingForAutomaticRetry = retryAt !== null && Date.parse(retryAt) > now;
  return {
    progress: job && job.status !== 'COMPLETED' ? Math.max(4, ((stages.indexOf(job.stage) + 1) / stages.length) * 100) : null,
    tone: job?.status === 'COMPLETED' ? 'success' : job?.status === 'FAILED' ? 'error' : 'primary',
    busy: job?.status === 'QUEUED' || job?.status === 'RUNNING' || retryAt !== null || pending,
    retry: job?.jobType === 'IMPORT' && (job.status === 'FAILED' || job.status === 'RETRYABLE')
      ? { disabled: retryPending || waitingForAutomaticRetry } : null,
    retryAt,
  };
}
