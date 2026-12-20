import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { toProfileSegments } from '@/features/workout/chart/workoutChartUtils';
import { getScheduledWorkout } from '@/features/workout/workoutApi';


/** Power profile of the next scheduled workout; shares the cache key of the scheduled-workout page. */
export function useNextWorkoutProfile(id?: string | null) {
  const workout = useQuery({
    queryKey: ['scheduled-workout', id],
    queryFn: () => getScheduledWorkout(id as string),
    enabled: !!id,
    staleTime: 60_000,
  });
  return useMemo(() => toProfileSegments(workout.data?.workoutStepsSnapshot ?? []), [workout.data]);
}
