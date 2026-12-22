import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import apiClient from '@/api/client';

import type { ActivitySensorQuality, CalibrationPoint, SensorOverrideRequest, SensorPeriod } from './types';

export const sensorQueryKeys = {
  all: ['v2', 'sensors'] as const,
  periods: ['v2', 'sensors', 'periods'] as const,
  calibration: ['v2', 'sensors', 'calibration'] as const,
  activity: (id?: string) => ['v2', 'sensors', 'activity', id] as const,
};

export function useSensorPeriods() {
  return useQuery({
    queryKey: sensorQueryKeys.periods,
    queryFn: async () => (await apiClient.get<SensorPeriod[]>('/v2/sensors/periods')).data,
  });
}

export function useCalibration() {
  return useQuery({
    queryKey: sensorQueryKeys.calibration,
    queryFn: async () => (await apiClient.get<CalibrationPoint[]>('/v2/sensors/calibration')).data,
  });
}

export function useActivitySensorQuality(activityId?: string) {
  return useQuery({
    queryKey: sensorQueryKeys.activity(activityId),
    enabled: Boolean(activityId),
    queryFn: async () => (await apiClient.get<ActivitySensorQuality>(`/v2/sensors/activities/${activityId}`)).data,
  });
}

function useInvalidateSensors() {
  const queryClient = useQueryClient();
  return () => Promise.all([
    queryClient.invalidateQueries({ queryKey: sensorQueryKeys.all }),
    // the server leaves rides with a failed meter out of the power records
    queryClient.invalidateQueries({ queryKey: ['personal-records'] }),
  ]);
}

export function useCreatePeriod() {
  const invalidate = useInvalidateSensors();
  return useMutation({
    mutationFn: async (period: SensorPeriod) => (await apiClient.post<SensorPeriod>('/v2/sensors/periods', period)).data,
    onSuccess: invalidate,
  });
}

export function useUpdatePeriodStatus() {
  const invalidate = useInvalidateSensors();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'ACTIVE' | 'REJECTED' }) =>
      (await apiClient.put<SensorPeriod>(`/v2/sensors/periods/${id}/status`, { status })).data,
    onSuccess: invalidate,
  });
}

export function useDeletePeriod() {
  const invalidate = useInvalidateSensors();
  return useMutation({
    mutationFn: async (id: string) => { await apiClient.delete(`/v2/sensors/periods/${id}`); },
    onSuccess: invalidate,
  });
}

export function useSetSensorOverride(activityId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (request: SensorOverrideRequest) =>
      (await apiClient.put<ActivitySensorQuality>(`/v2/sensors/activities/${activityId}/override`, request)).data,
    onSuccess: saved => queryClient.setQueryData(sensorQueryKeys.activity(activityId), saved),
  });
}
