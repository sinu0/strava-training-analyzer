import { useQuery } from '@tanstack/react-query';

import apiClient from '@/api/client';
import { POLL_FAST } from '@/constants/queryConfig';
import type { ActivityHeatmapData, ActivitySummaryPage } from '@/types/activity';
import type { ActivityFilters, InfiniteActivityFilters } from '@/types/query';

function buildActivityParams(filters: ActivityFilters | InfiniteActivityFilters | undefined, page: number, size: number): URLSearchParams {
  const params = new URLSearchParams();
  if (filters?.sportType) params.set('sportType', filters.sportType);
  if (filters?.from) params.set('from', filters.from);
  if (filters?.to) params.set('to', filters.to);
  if (filters?.minDistanceKm != null) params.set('minDistanceKm', String(filters.minDistanceKm));
  if (filters?.maxDistanceKm != null) params.set('maxDistanceKm', String(filters.maxDistanceKm));
  if (filters?.minDurationMin != null) params.set('minDurationMin', String(filters.minDurationMin));
  if (filters?.maxDurationMin != null) params.set('maxDurationMin', String(filters.maxDurationMin));
  if (filters?.minAvgPowerW != null) params.set('minAvgPowerW', String(filters.minAvgPowerW));
  if (filters?.maxAvgPowerW != null) params.set('maxAvgPowerW', String(filters.maxAvgPowerW));
  if (filters?.minAvgHr != null) params.set('minAvgHr', String(filters.minAvgHr));
  if (filters?.maxAvgHr != null) params.set('maxAvgHr', String(filters.maxAvgHr));
  params.set('page', String(page));
  params.set('size', String(size));
  return params;
}

export function useActivities(filters?: ActivityFilters) {
  return useQuery<ActivitySummaryPage>({
    queryKey: ['activities', filters],
    queryFn: async () => {
      const params = buildActivityParams(filters, filters?.page ?? 0, filters?.size ?? 20);
      const { data } = await apiClient.get<ActivitySummaryPage>('/activities', { params });
      return data;
    },
  });
}

/** Poll while the backend is still building tracks; stop once the aggregate is complete. */
export function heatmapPollInterval(data: Pick<ActivityHeatmapData, 'status' | 'pendingCount'> | undefined) {
  return data && (data.pendingCount > 0 || data.status === 'rebuilding') ? POLL_FAST : false;
}

export function useRouteHeatmap() {
  return useQuery<ActivityHeatmapData>({
    queryKey: ['activityRouteHeatmap'],
    queryFn: async () => {
      const { data } = await apiClient.get<ActivityHeatmapData>('/activities/heatmap', {
        params: { includeSegments: false },
      });
      return data;
    },
    refetchInterval: (query) => heatmapPollInterval(query.state.data),
  });
}
