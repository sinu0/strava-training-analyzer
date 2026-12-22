import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type AxiosRequestConfig } from 'axios';

import apiClient from '@/api/client';
import type { components } from '@/api/generated/schema';
import { STALE_STANDARD } from '@/constants/queryConfig';

export type AiText = components['schemas']['AiTextDto'];

/** What the text is about, as in the URL. */
export type AiTextSubject = 'today' | `rides/${string}`;

export const AI_TEXTS_KEY = ['v2', 'ai-texts'] as const;

/** `text` only reads what is saved; `write` may ask the AI provider, which costs money. */
export function useAiText(subject: AiTextSubject) {
  const queryClient = useQueryClient();
  const queryKey = [...AI_TEXTS_KEY, subject];
  const url = `/v2/ai/texts/${subject}`;
  // the card reports a failed text itself, and an optional text is no reason for a global error
  const silent: AxiosRequestConfig & { skipErrorNotification: boolean } = { skipErrorNotification: true };
  const text = useQuery<AiText>({
    queryKey,
    queryFn: async () => (await apiClient.get<AiText>(url, silent)).data,
    staleTime: STALE_STANDARD,
  });
  const write = useMutation<AiText, Error, void>({
    mutationFn: async () => (await apiClient.post<AiText>(url, undefined, silent)).data,
    onSuccess: (written) => { queryClient.setQueryData(queryKey, written); },
  });
  return { text: text.data, write };
}
