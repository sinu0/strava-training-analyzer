import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import apiClient from '@/api/client';

import type { ActivityForm, FormHistory, FormModelStatus } from './types';

export const formQueryKeys = {
  all: ['v2', 'form'] as const,
  model: ['v2', 'form', 'model'] as const,
  history: (from: string, to: string) => ['v2', 'form', 'history', from, to] as const,
  activity: (id?: string) => ['v2', 'form', 'activity', id] as const,
};

function isTraining(model?: FormModelStatus) {
  return Boolean(model?.activeJob) || model?.status === 'RUNNING';
}

/** Model card; polls while a training job runs and refreshes all form data when it finishes. */
export function useFormModel(enabled = true) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: formQueryKeys.model,
    enabled,
    queryFn: async () => (await apiClient.get<FormModelStatus>('/v2/form/model')).data,
    refetchInterval: current => (isTraining(current.state.data) ? 3000 : false),
  });
  const training = isTraining(query.data);
  const wasTraining = useRef(training);
  useEffect(() => {
    if (wasTraining.current && !training) {
      void queryClient.invalidateQueries({ queryKey: formQueryKeys.all });
    }
    wasTraining.current = training;
  }, [training, queryClient]);
  return { ...query, training };
}

/** Daily form for the inclusive range [from, to]. */
export function useFormHistory(from: string, to: string, enabled = true) {
  return useQuery({
    queryKey: formQueryKeys.history(from, to),
    enabled,
    queryFn: async () => {
      const end = new Date(`${to}T12:00:00Z`);
      end.setUTCDate(end.getUTCDate() + 1);
      const params = { from, to: end.toISOString().slice(0, 10) };
      return (await apiClient.get<FormHistory>('/v2/form/history', { params })).data;
    },
  });
}

/** Form of one ride; `null` when the ride has no score (no segments, model off or not trained). */
export function useActivityForm(activityId?: string) {
  return useQuery({
    queryKey: formQueryKeys.activity(activityId),
    enabled: Boolean(activityId),
    queryFn: async () => {
      const response = await apiClient.get<ActivityForm>(`/v2/form/activities/${activityId}`);
      return response.status === 204 ? null : response.data;
    },
  });
}

export function useTrainFormModel() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => (await apiClient.post('/v2/form/jobs')).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: formQueryKeys.model }),
  });
}
