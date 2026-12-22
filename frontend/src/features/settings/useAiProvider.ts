import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import apiClient from '@/api/client';
import type { components } from '@/api/generated/schema';
import { STALE_STANDARD } from '@/constants/queryConfig';
import { AI_TEXTS_KEY } from '@/features/ai-texts/useAiText';

export type AiProvider = components['schemas']['AiProviderDto'];
export type AiProviderUpdate = components['schemas']['AiProviderUpdateDto'];
export type AiConnectionCheck = components['schemas']['AiConnectionCheckDto'];

export const AI_PROVIDER_KEY = ['v2', 'ai-provider'] as const;

export function useAiProvider() {
  return useQuery<AiProvider>({
    queryKey: AI_PROVIDER_KEY,
    queryFn: async () => (await apiClient.get<AiProvider>('/v2/ai/provider')).data,
    staleTime: STALE_STANDARD,
  });
}

export function useSaveAiProvider() {
  const queryClient = useQueryClient();
  return useMutation<AiProvider, Error, AiProviderUpdate>({
    mutationFn: async (update) => (await apiClient.put<AiProvider>('/v2/ai/provider', update)).data,
    onSuccess: (saved) => { queryClient.setQueryData(AI_PROVIDER_KEY, saved); },
  });
}

export function useDeleteAiProvider() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, void>({
    mutationFn: async () => { await apiClient.delete('/v2/ai/provider'); },
    onSuccess: () => { queryClient.setQueryData<AiProvider>(AI_PROVIDER_KEY, { apiKeySaved: false }); },
  });
}

/** The consent to send training numbers to the saved provider. */
export function useEnableAiTexts() {
  const queryClient = useQueryClient();
  return useMutation<AiProvider, Error, boolean>({
    mutationFn: async (enabled) => (await apiClient.put<AiProvider>('/v2/ai/provider/texts', undefined, { params: { enabled } })).data,
    onSuccess: (saved) => {
      queryClient.setQueryData(AI_PROVIDER_KEY, saved);
      queryClient.removeQueries({ queryKey: AI_TEXTS_KEY });
    },
  });
}

/** One tiny request to the saved provider; sends no training data. */
export function useCheckAiProvider() {
  return useMutation<AiConnectionCheck, Error, void>({
    mutationFn: async () => (await apiClient.post<AiConnectionCheck>('/v2/ai/provider/check')).data,
  });
}
