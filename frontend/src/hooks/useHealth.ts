import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import apiClient from '@/api/client';
import { STALE_STANDARD } from '@/constants/queryConfig';
import type { HealthOverview, HealthDay, RecoveryStatus } from '@/types/health';

export function useHealthOverview(days = 30) {
  return useQuery<HealthOverview>({
    queryKey: ['healthOverview', days],
    queryFn: async () => {
      const { data } = await apiClient.get<HealthOverview>('/health/overview', {
        params: { days },
      });
      return data;
    },
    staleTime: STALE_STANDARD,
  });
}

export function useHealthTimeline(from: string, to: string) {
  return useQuery<HealthDay[]>({
    queryKey: ['healthTimeline', from, to],
    queryFn: async () => {
      const { data } = await apiClient.get<HealthDay[]>('/health/timeline', {
        params: { from, to },
      });
      return data;
    },
    enabled: !!from && !!to,
    staleTime: STALE_STANDARD,
  });
}

export function useRecoveryStatus() {
  return useQuery<RecoveryStatus>({
    queryKey: ['recoveryStatus'],
    queryFn: async () => {
      const { data } = await apiClient.get<RecoveryStatus>('/health/recovery');
      return data;
    },
    staleTime: STALE_STANDARD,
  });
}

export type HealthMetricsInput = Partial<Record<'hrvRmssd' | 'restingHrBpm' | 'sleepScore' | 'bodyBattery' | 'stressAvg', number>>;

/** Saves today's manual health entry; overview, timeline and recovery all derive from it. */
export function useSaveHealthMetrics() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: HealthMetricsInput) => {
      await apiClient.put('/health/metrics', body, { skipErrorNotification: true }); // the form shows the reason
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['healthOverview'] });
      void queryClient.invalidateQueries({ queryKey: ['healthTimeline'] });
      void queryClient.invalidateQueries({ queryKey: ['recoveryStatus'] });
    },
  });
}
