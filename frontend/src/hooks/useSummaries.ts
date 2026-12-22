import { useQuery } from '@tanstack/react-query';

import apiClient from '@/api/client';
import type { ActivitySummary, ActivitySummaryPage } from '@/types/activity';
import type { WeeklySummary } from '@/types/analytics';

/** Newest week first; the API answers oldest first. */
export function useWeeklySummaries(weeks = 8) {
  return useQuery<WeeklySummary[]>({
    queryKey: ['weeklySummaries', weeks],
    queryFn: async () => {
      const { data } = await apiClient.get<WeeklySummary[]>('/analytics/weekly', { params: { weeks } });
      return data.sort((a, b) => b.weekStart.localeCompare(a.weekStart));
    },
  });
}

export function useRecentActivities(size = 5) {
  return useQuery<ActivitySummary[]>({
    queryKey: ['recentActivities', size],
    queryFn: async () => {
      const { data } = await apiClient.get<ActivitySummaryPage>('/v2/activities', {
        params: { page: 0, size },
      });
      return data.items;
    },
  });
}

/** Every activity with photos, newest first; the list above carries no photos. */
export function useActivitiesWithPhotos() {
  return useQuery<ActivitySummary[]>({
    queryKey: ['recentActivities', 'photos'],
    queryFn: async () => (await apiClient.get<ActivitySummary[]>('/v2/activities/photos')).data,
  });
}
