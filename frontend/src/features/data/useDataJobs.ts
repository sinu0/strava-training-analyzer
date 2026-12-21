import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';

import apiClient from '@/api/client';
import { invalidateAfterDataChange } from '@/hooks/queryInvalidation';

import { isJobActive } from './dataJobsModel';

export type ImportMode = 'RECENT' | 'FULL' | 'POWER_PROVENANCE' | 'PHOTOS' | 'STREAMS';

export interface DataQualitySummary {
  totalActivities: number;
  assessedActivities: number;
  available: number;
  partial: number;
  unknown: number;
  unassessed: number;
  measuredPowerActivities: number;
  estimatedPowerActivities: number;
  unknownPowerProvenanceActivities: number;
}

export interface ProcessingJob {
  id: string;
  jobType: string;
  mode: string;
  stage: string;
  status: 'QUEUED' | 'RUNNING' | 'RETRYABLE' | 'FAILED' | 'COMPLETED';
  attempt: number;
  errorMessage?: string | null;
  createdAt: string;
  startedAt?: string | null;
  completedAt?: string | null;
  retryAt?: string | null;
  updatedAt: string;
}

const LATEST_JOB_KEY = ['v2', 'jobs', 'latest'];
const jobKey = (id: string | undefined) => ['v2', 'jobs', id];

export function useDataQualitySummary() {
  return useQuery({
    queryKey: ['v2', 'data-quality', 'summary'],
    queryFn: async () => (await apiClient.get<DataQualitySummary>('/v2/data-quality/summary')).data,
  });
}

/**
 * Refreshes every cache when an active job ends, however it ended: a failed or rate-limited one has stored rides too.
 * A job first seen already ended is not news; an active one replaced by a newer job has ended.
 */
function useRefreshOnJobEnd(job?: ProcessingJob | null) {
  const queryClient = useQueryClient();
  const activeJobId = useRef<string | null>(null);
  useEffect(() => {
    if (!job) return;
    const stillActive = isJobActive(job);
    const ended = activeJobId.current !== null && (!stillActive || job.id !== activeJobId.current);
    activeJobId.current = stillActive ? job.id : null;
    if (ended) invalidateAfterDataChange(queryClient);
  }, [job, queryClient]);
}

export function useProcessingJob(id?: string) {
  const query = useQuery({
    queryKey: jobKey(id),
    enabled: Boolean(id),
    queryFn: async () => (await apiClient.get<ProcessingJob>(`/v2/jobs/${id}`)).data,
    refetchInterval: q => jobRefetchInterval(q.state.data),
  });
  useRefreshOnJobEnd(query.data);
  return query;
}

export function useLatestProcessingJob() {
  const query = useQuery({
    queryKey: LATEST_JOB_KEY,
    queryFn: async () => {
      const response = await apiClient.get<ProcessingJob>('/v2/jobs/latest');
      return response.status === 204 ? null : response.data;
    },
    refetchInterval: q => jobRefetchInterval(q.state.data),
  });
  useRefreshOnJobEnd(query.data);
  return query;
}

function jobRefetchInterval(job?: ProcessingJob | null) {
  if (isJobActive(job)) return 1500;
  if (job?.status === 'RETRYABLE' && job.retryAt) {
    const untilRetry = Date.parse(job.retryAt) - Date.now();
    return Math.max(1500, Math.min(untilRetry + 1000, 60_000));
  }
  return false;
}

/** The job started on this screen, otherwise the latest one, so leaving the screen does not lose a running job. */
export function useTrackedJob() {
  const [startedId, setStartedId] = useState<string>();
  const started = useProcessingJob(startedId);
  const latest = useLatestProcessingJob();
  const follow = useCallback((job: ProcessingJob) => setStartedId(job.id), []);
  return { job: (startedId ? started.data : latest.data) ?? undefined, follow };
}

/** Caches a job the backend just queued: even one that ends before the first poll is then seen active and ending. */
function useCacheStartedJob() {
  const queryClient = useQueryClient();
  return (job: ProcessingJob) => {
    queryClient.setQueryData(jobKey(job.id), job);
    queryClient.setQueryData(LATEST_JOB_KEY, job);
    void queryClient.invalidateQueries({ queryKey: ['syncStatus'] });
  };
}

export function useCreateImportJob() {
  const onSuccess = useCacheStartedJob();
  return useMutation({
    mutationFn: async (mode: ImportMode) => (await apiClient.post<ProcessingJob>('/v2/import-jobs', { mode })).data,
    onSuccess,
  });
}

export function useCreateRecalculationJob() {
  const onSuccess = useCacheStartedJob();
  return useMutation({
    mutationFn: async () => (await apiClient.post<ProcessingJob>('/v2/recalculation-jobs')).data,
    onSuccess,
  });
}

export function useRetryJob() {
  const onSuccess = useCacheStartedJob();
  return useMutation({
    mutationFn: async (id: string) => (await apiClient.post<ProcessingJob>(`/v2/jobs/${id}/retry`)).data,
    onSuccess,
  });
}
