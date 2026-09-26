import { useQuery } from '@tanstack/react-query';

import apiClient from '@/api/client';

import type { Forecast, HrModelHistory, RideCardiacCost, TrainingBlocks, TrainingState } from './types';

/** Heart-rate model markers for the inclusive range [from, to]. */
export function useHrModelHistory(from: string, to: string, enabled = true) {
  return useQuery({
    queryKey: ['v2', 'fitness', 'hr-model', from, to],
    enabled,
    queryFn: async () => {
      const end = new Date(`${to}T12:00:00Z`);
      end.setUTCDate(end.getUTCDate() + 1);
      return (await apiClient.get<HrModelHistory>('/v2/fitness/hr-model', {
        params: { from, to: end.toISOString().slice(0, 10) },
      })).data;
    },
  });
}

export function useRideCardiacCost(activityId?: string) {
  return useQuery({
    queryKey: ['v2', 'fitness', 'ride', activityId],
    enabled: Boolean(activityId),
    queryFn: async () => {
      const response = await apiClient.get<RideCardiacCost>(`/v2/fitness/activities/${activityId}`);
      return response.status === 204 ? null : response.data;
    },
  });
}

export function useLatestTrainingState() {
  return useQuery({
    queryKey: ['v2', 'fitness', 'state', 'latest'],
    queryFn: async () => {
      const response = await apiClient.get<TrainingState>('/v2/fitness/state/latest');
      return response.status === 204 ? null : response.data;
    },
  });
}

export function useForecast() {
  return useQuery({
    queryKey: ['v2', 'fitness', 'forecast'],
    queryFn: async () => {
      const response = await apiClient.get<Forecast>('/v2/fitness/forecast');
      return response.status === 204 ? null : response.data;
    },
  });
}

export function useTrainingBlocks() {
  return useQuery({
    queryKey: ['v2', 'fitness', 'blocks'],
    queryFn: async () => (await apiClient.get<TrainingBlocks>('/v2/fitness/blocks')).data,
  });
}
