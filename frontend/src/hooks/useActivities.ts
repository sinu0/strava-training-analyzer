import { useQuery } from '@tanstack/react-query';

import apiClient from '@/api/client';
import { POLL_FAST } from '@/constants/queryConfig';
import type { ActivityHeatmapData } from '@/types/activity';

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
