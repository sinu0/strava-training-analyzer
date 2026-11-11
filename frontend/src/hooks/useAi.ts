import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';

import apiClient from '@/api/client';
import { STALE_REALTIME, STALE_STANDARD } from '@/constants/queryConfig';
import type {
  AiModuleStatus,
  AiSettings,
  AiSettingsUpdate,
  AiValidationReport,
  PredictionRequest,
  PredictionResponse,
} from '@/types/ai';

const PREDICTION_RECOVERY_ATTEMPTS = 8;
const PREDICTION_RECOVERY_DELAY_MS = 3_000;
const PREDICTION_RECOVERY_LIMIT = 3;
const PREDICTION_RECOVERY_CLOCK_SKEW_MS = 5_000;

type SilentRequestConfig = {
  params?: Record<string, string | number>;
  skipErrorNotification?: boolean;
};

function sleep(milliseconds: number) {
  return new Promise<void>((resolve) => {
    globalThis.setTimeout(resolve, milliseconds);
  });
}

function isGatewayTimeout(error: unknown) {
  return axios.isAxiosError(error) && error.response?.status === 504;
}

function isRecoveredPrediction(prediction: PredictionResponse, requestStartedAt: number) {
  const createdAt = Date.parse(prediction.createdAt);
  return Number.isFinite(createdAt) && createdAt >= requestStartedAt - PREDICTION_RECOVERY_CLOCK_SKEW_MS;
}

async function recoverTimedOutPrediction(
  predictionType: PredictionRequest['predictionType'],
  requestStartedAt: number,
) {
  const requestConfig: SilentRequestConfig = {
    params: { type: predictionType, limit: PREDICTION_RECOVERY_LIMIT },
    skipErrorNotification: true,
  };

  for (let attempt = 0; attempt < PREDICTION_RECOVERY_ATTEMPTS; attempt += 1) {
    const { data } = await apiClient.get<PredictionResponse[]>('/ai/predictions', requestConfig);
    const recoveredPrediction = data.find((prediction) => isRecoveredPrediction(prediction, requestStartedAt));

    if (recoveredPrediction) {
      return recoveredPrediction;
    }

    if (attempt < PREDICTION_RECOVERY_ATTEMPTS - 1) {
      await sleep(PREDICTION_RECOVERY_DELAY_MS);
    }
  }

  return null;
}

export async function requestPredictionWithRecovery(request: PredictionRequest) {
  const requestStartedAt = Date.now();
  const requestConfig: SilentRequestConfig = { skipErrorNotification: true };

  try {
    const { data } = await apiClient.post<PredictionResponse>('/ai/predict', request, requestConfig);
    return data;
  } catch (error) {
    if (isGatewayTimeout(error)) {
      const recoveredPrediction = await recoverTimedOutPrediction(request.predictionType, requestStartedAt);
      if (recoveredPrediction) {
        return recoveredPrediction;
      }
    }

    throw error;
  }
}

export function useAiStatus() {
  return useQuery<AiModuleStatus>({
    queryKey: ['aiStatus'],
    queryFn: async () => {
      const { data } = await apiClient.get<AiModuleStatus>('/ai/status');
      return data;
    },
    staleTime: STALE_REALTIME,
  });
}

export function useAiValidationReport() {
  return useQuery<AiValidationReport>({
    queryKey: ['aiValidationReport'],
    queryFn: async () => {
      const { data } = await apiClient.get<AiValidationReport>('/ai/validation-report');
      return data;
    },
    staleTime: STALE_STANDARD,
  });
}

export function useRunAiBatch() {
  const queryClient = useQueryClient();
  return useMutation<{ success: number; skipped: number; failed: number; message: string }, Error, boolean>({
    mutationFn: async (skipExisting) => {
      const { data } = await apiClient.post(
        `/ai/batch/run?skipExisting=${skipExisting}`
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['todayAiTips'] });
    },
  });
}

// --- AI settings (preferred language of generated text) ---

const AI_SETTINGS_KEY = ['v2', 'ai-settings'] as const;

export function useAiSettings() {
  return useQuery<AiSettings>({
    queryKey: AI_SETTINGS_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<AiSettings>('/v2/ai/settings');
      return data;
    },
    staleTime: STALE_STANDARD,
  });
}

export function useUpdateAiSettings() {
  const queryClient = useQueryClient();
  return useMutation<AiSettings, Error, AiSettingsUpdate>({
    mutationFn: async (update) => {
      const { data } = await apiClient.put<AiSettings>('/v2/ai/settings', update);
      return data;
    },
    onSuccess: (settings) => {
      queryClient.setQueryData(AI_SETTINGS_KEY, settings);
    },
  });
}
