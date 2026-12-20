import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import apiClient from '@/api/client';
import { POLL_FAST, STALE_STATIC } from '@/constants/queryConfig';
import type { WeatherJobStatus } from '@/types/admin';
import { toWeatherData, type WeatherGradient, type WeatherLocation } from '@/types/analytics';

export function useWeatherLocations() {
  return useQuery<WeatherLocation[]>({
    queryKey: ['weatherLocations'],
    queryFn: async () => {
      const { data } = await apiClient.get<WeatherLocation[]>('/weather/locations');
      return data;
    },
  });
}

export function useWeatherGradient(location: string | undefined) {
  return useQuery<WeatherGradient>({
    queryKey: ['weatherGradient', location],
    queryFn: async () => {
      const { data } = await apiClient.get<WeatherGradient>('/weather/gradient', {
        params: { location },
      });
      return { ...data, current: toWeatherData(data.current) };
    },
    enabled: !!location,
    staleTime: STALE_STATIC,
  });
}

export function useWeatherPointGradient(
  lat: number | undefined,
  lon: number | undefined,
  label?: string,
) {
  return useQuery<WeatherGradient>({
    queryKey: ['weatherPointGradient', lat, lon, label],
    queryFn: async () => {
      const { data } = await apiClient.get<WeatherGradient>('/weather/gradient/point', {
        params: { lat, lon, label },
      });
      return { ...data, current: toWeatherData(data.current) };
    },
    enabled: lat != null && lon != null,
    staleTime: STALE_STATIC,
  });
}

export function useAddWeatherLocation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (params: { name: string; lat: number; lon: number }) => {
      const { data } = await apiClient.post<WeatherLocation>('/weather/locations', null, {
        params,
      });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['weatherLocations'] });
      queryClient.invalidateQueries({ queryKey: ['weatherGradient'] });
    },
  });
}

export function useDeleteWeatherLocation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (name: string) => {
      await apiClient.delete(`/weather/locations/${encodeURIComponent(name)}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['weatherLocations'] });
      queryClient.invalidateQueries({ queryKey: ['weatherGradient'] });
    },
  });
}

export function useActivateWeatherLocation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (name: string) => {
      const { data } = await apiClient.put<WeatherLocation>(
        `/weather/locations/${encodeURIComponent(name)}/activate`,
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['weatherLocations'] });
      queryClient.invalidateQueries({ queryKey: ['weatherGradient'] });
    },
  });
}

export function useRefreshWeatherCache() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (location: string) => {
      await apiClient.post('/weather/gradient/refresh', null, {
        params: { location },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['weatherGradient'] });
    },
  });
}

export function useRefreshAllWeatherCache() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await apiClient.post('/weather/gradient/refresh-all');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['weatherGradient'] });
      queryClient.invalidateQueries({ queryKey: ['weatherJobStatus'] });
    },
  });
}

export function useWeatherJobStatus() {
  return useQuery<WeatherJobStatus>({
    queryKey: ['weatherJobStatus'],
    queryFn: async () => {
      const { data } = await apiClient.get<WeatherJobStatus>('/admin/weather-job-status');
      return data;
    },
    refetchInterval: (query) => {
      return query.state.data?.status === 'in_progress' ? POLL_FAST : false;
    },
  });
}
