import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import apiClient from '@/api/client';

import type { ActivityFeedback, ActivityFeedbackRequest, PendingFeedbackList } from './types';

export const feedbackQueryKeys = {
  pending: ['v2', 'activity-feedback', 'pending'] as const,
  activity: (id?: string) => ['v2', 'activity-feedback', id] as const,
};

/** Activities that still need an RPE; re-checked on focus and every few minutes (new imports). */
export function usePendingFeedback(enabled = true) {
  return useQuery({
    queryKey: feedbackQueryKeys.pending,
    enabled,
    queryFn: async () => (await apiClient.get<PendingFeedbackList>('/v2/activity-feedback/pending')).data,
    refetchInterval: 5 * 60_000,
    refetchOnWindowFocus: true,
  });
}

export function useActivityFeedback(activityId?: string) {
  return useQuery({
    queryKey: feedbackQueryKeys.activity(activityId),
    enabled: Boolean(activityId),
    queryFn: async () => {
      const response = await apiClient.get<ActivityFeedback>(`/v2/activities/${activityId}/feedback`);
      return response.status === 204 ? null : response.data;
    },
  });
}

export function useSaveFeedback() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ activityId, request }: { activityId: string; request: ActivityFeedbackRequest }) =>
      (await apiClient.put<ActivityFeedback>(`/v2/activities/${activityId}/feedback`, request)).data,
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: feedbackQueryKeys.pending });
      queryClient.setQueryData(feedbackQueryKeys.activity(saved.activityId), saved);
    },
  });
}
