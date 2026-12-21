import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import apiClient from '@/api/client';
import type { SaveReadinessCheckInInput, ReadinessData } from '@/types/analytics';

export function useReadiness() {
  return useQuery<ReadinessData>({
    queryKey: ['readiness'],
    queryFn: async () => {
      const { data } = await apiClient.get<ReadinessData>('/analytics/readiness');
      return data;
    },
  });
}

export function useSaveReadinessCheckIn() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: SaveReadinessCheckInInput) => {
      const { data } = await apiClient.post<ReadinessData>('/analytics/readiness/check-in', payload);
      return data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['readiness'], data);
      queryClient.invalidateQueries({ queryKey: ['readiness'] });
      // the coach's recommendation on Today reads the check-in too
      queryClient.invalidateQueries({ queryKey: ['v2', 'today'] });
    },
  });
}
