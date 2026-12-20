import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import apiClient from '@/api/client';
import { POLL_FAST, STALE_REALTIME } from '@/constants/queryConfig';
import { invalidateAfterDataChange } from '@/hooks/queryInvalidation';
import type { AutoSyncConfig, NewActivitiesCheck, SyncStatus } from '@/types/admin';

export function useSyncStatus() {
  return useQuery<SyncStatus>({
    queryKey: ['syncStatus'],
    queryFn: async () => {
      const { data } = await apiClient.get<SyncStatus>('/sync/status');
      return data;
    },
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (status === 'in_progress') return POLL_FAST;
      if (status === 'rate_limited') return STALE_REALTIME;
      return false;
    },
  });
}

export function useSyncFull() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post<SyncStatus>('/sync/strava/full');
      return data;
    },
    onSuccess: () => {
      invalidateAfterDataChange(queryClient);
    },
  });
}

export function useSyncRecent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post<SyncStatus>('/sync/strava/recent');
      return data;
    },
    onSuccess: () => {
      invalidateAfterDataChange(queryClient);
    },
  });
}

export function useSyncActivityPhotos() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post<SyncStatus>('/sync/strava/photos');
      return data;
    },
    onSuccess: () => {
      invalidateAfterDataChange(queryClient);
    },
  });
}

export function useResyncStreams() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post<SyncStatus>('/sync/strava/resync-streams');
      return data;
    },
    onSuccess: () => {
      invalidateAfterDataChange(queryClient);
    },
  });
}

export function useCheckNewActivities(enabled = true) {
  return useQuery<NewActivitiesCheck>({
    queryKey: ['newActivitiesCheck'],
    queryFn: async () => {
      const { data } = await apiClient.get<NewActivitiesCheck>('/sync/strava/check');
      return data;
    },
    refetchInterval: 300000,
    enabled,
  });
}

export function useAutoSyncConfig() {
  return useQuery<AutoSyncConfig>({
    queryKey: ['autoSyncConfig'],
    queryFn: async () => {
      const { data } = await apiClient.get<AutoSyncConfig>('/sync/auto-sync-config');
      return data;
    },
  });
}

export function useUpdateAutoSyncConfig() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (intervalMinutes: number) => {
      const { data } = await apiClient.put<AutoSyncConfig>('/sync/auto-sync-config', { intervalMinutes });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['autoSyncConfig'] });
    },
  });
}

export function useRecalculateMetrics() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await apiClient.post('/sync/recalculate-metrics');
    },
    onSuccess: () => {
      invalidateAfterDataChange(queryClient);
    },
  });
}

export function useRecalculateAllActivityMetrics() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await apiClient.post('/sync/recalculate-activity-metrics');
    },
    onSuccess: () => {
      invalidateAfterDataChange(queryClient);
    },
  });
}



export function useRebuildHeatmap() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post<{ status: string; message: string }>('/admin/heatmap/rebuild');
      return data;
    },
    // The rebuild runs in the background; refetching surfaces its pending count and starts polling.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['activityRouteHeatmap'] }),
  });
}

export function useRebuildFtpHistory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post<{ status: string; message: string }>('/admin/ftp-history/rebuild');
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ftpProgress'] });
      queryClient.invalidateQueries({ queryKey: ['trends'] });
    },
  });
}

export function useRecalculateAllTrainingEffects() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post<{ status: string; total: number; success: number; failed: number }>(
        '/admin/recalculate-all-training-effects');
      return data;
    },
    onSuccess: () => {
      invalidateAfterDataChange(queryClient);
    },
  });
}
