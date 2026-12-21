import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import apiClient from '@/api/client';
import type { FtpProgress } from '@/types/analytics';
import type { AthleteProfile } from '@/types/profile';

export function useProfile() {
  return useQuery<AthleteProfile>({
    queryKey: ['profile'],
    queryFn: async () => {
      const { data } = await apiClient.get<AthleteProfile>('/profile');
      return data;
    },
    retry: false,
  });
}

/** Partial profile update — the backend keeps fields that are omitted. */
export interface UpdateProfileParams {
  name?: string;
  ftpWatts?: number | null;
  weightKg?: number | null;
  lthrBpm?: number | null;
  maxHrBpm?: number | null;
  restingHrBpm?: number | null;
  dateOfBirth?: string | null;
  heightCm?: number | null;
  sex?: string | null;
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (params: UpdateProfileParams) => {
      const { data } = await apiClient.put<AthleteProfile>('/profile', params);
      return data;
    },
    onSuccess: (saved) => {
      queryClient.setQueryData(['profile'], saved);
      queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
  });
}

export function useFtpProgress(from?: string, to?: string) {
  return useQuery<FtpProgress>({
    queryKey: ['ftpProgress', from, to],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      const query = params.toString() ? `?${params.toString()}` : '';
      const { data } = await apiClient.get<FtpProgress>(`/analytics/ftp-progress${query}`);
      return data;
    },
  });
}
