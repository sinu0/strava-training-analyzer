import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import apiClient from '@/api/client';
import type { StravaConfig, StravaConnectResponse } from '@/types/admin';

export function useStravaConfig() {
  return useQuery<StravaConfig>({
    queryKey: ['stravaConfig'],
    queryFn: async () => {
      const { data } = await apiClient.get<StravaConfig>('/admin/strava-config');
      return data;
    },
  });
}

export function useStravaConnect() {
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.get<StravaConnectResponse>('/auth/strava/connect', { notifyWhenUnreachable: true });
      return data;
    },
  });
}

export function useUpdateStravaConfig() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (params: { clientId?: string; clientSecret?: string; redirectUri?: string }) => {
      const { data } = await apiClient.put<StravaConfig>('/admin/strava-config', params);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stravaConfig'] });
    },
  });
}

export function useResetStravaConfig() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.delete<StravaConfig>('/admin/strava-config');
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stravaConfig'] });
    },
  });
}


