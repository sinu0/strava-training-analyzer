import type { components } from '@/api/generated/schema';
import type { ApiShape, Schemas } from '@/types/schema';
export type PredictionRequest = ApiShape<Schemas['PredictionRequestDto'], {
  predictionType: PredictionType;
  modelId?: string;
  extraParameters?: Record<string, string>;
}>;

export type PredictionResponse = ApiShape<Schemas['PredictionResponseDto'], {
  structuredData: Record<string, unknown>;
  accuracyScore?: Schemas['PredictionResponseDto']['accuracyScore'];
  actualData?: Schemas['PredictionResponseDto']['actualData'];
  verifiedAt?: Schemas['PredictionResponseDto']['verifiedAt'];
}>;

export type AiModuleStatus = ApiShape<Schemas['AiModuleStatusDto'], {
  batchEnabled?: boolean;
  batchCron?: string;
  todayTipsReady?: boolean;
  providerStatus: 'DISABLED' | 'NOT_CONFIGURED' | 'UNAVAILABLE' | 'AVAILABLE';
  knowledgeStatus: 'DISABLED' | 'UNAVAILABLE' | 'EMPTY' | 'AVAILABLE';
  knowledgeCorpusVersion?: string | null;
  noteQueueStatus: 'DISABLED' | 'UNAVAILABLE' | 'PAUSED_PROVIDER_UNAVAILABLE' | 'READY';
  noteQueueSuspendedUntil?: string | null;
}>;

export type AiValidationReport = ApiShape<Schemas['AiValidationReportDto'], {
  status: 'UNAVAILABLE' | 'INSUFFICIENT_DATA' | 'AVAILABLE';
  meanAccuracy: number | null;
  meanConfidence: number | null;
  calibrationGap: number | null;
  samplesByType: Record<string, number>;
  provenance: 'POST_PREDICTION_VERIFICATION';
}>;

export type PredictionType =
  | 'FTP_PREDICTION'
  | 'FATIGUE_PREDICTION'
  | 'TRAINING_TYPE_RECOMMENDATION'
  | 'PERFORMANCE_TREND'
  | 'OVERTRAINING_RISK'
  | 'RACE_READINESS'
  | 'TRAINING_COACH_SUMMARY';

/** Preferred language of AI-generated text (`/v2/ai/settings`). */
export type AiSettings = components['schemas']['AiSettingsDto'];
export type AiLanguage = 'pl' | 'en';
export type AiCoachingStyle = 'BALANCED_ADVISOR' | 'CONSERVATIVE_SCIENTIST' | 'AGGRESSIVE_COACH';
/** Partial update — a missing field keeps its saved value. */
export interface AiSettingsUpdate {
  language?: AiLanguage;
  coachingStyle?: AiCoachingStyle;
}
