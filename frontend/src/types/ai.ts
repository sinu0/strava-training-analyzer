import type { components } from '@/api/generated/schema';
export interface PredictionRequest {
  predictionType: PredictionType;
  modelId?: string;
  extraParameters?: Record<string, string>;
}

export interface PredictionResponse {
  id: string;
  predictionType: string;
  modelId: string;
  providerName: string;
  summary: string;
  detail: string;
  structuredData: Record<string, unknown>;
  confidence: number;
  createdAt: string;
}

export interface AiModuleStatus {
  enabled: boolean;
  batchEnabled?: boolean;
  batchCron?: string;
  todayTipsReady?: boolean;
  activeProvider: string;
  activeModel: string;
  modelAvailable: boolean;
  providerStatus: 'DISABLED' | 'NOT_CONFIGURED' | 'UNAVAILABLE' | 'AVAILABLE';
  knowledgeStatus: 'DISABLED' | 'UNAVAILABLE' | 'EMPTY' | 'AVAILABLE';
  knowledgeDocuments: number;
  knowledgeCorpusVersion?: string | null;
  noteQueueStatus: 'DISABLED' | 'UNAVAILABLE' | 'PAUSED_PROVIDER_UNAVAILABLE' | 'READY';
  noteQueueSuspendedUntil?: string | null;
  availableProviders: string[];
  availablePredictionTypes: string[];
}

export interface AiValidationReport {
  status: 'UNAVAILABLE' | 'INSUFFICIENT_DATA' | 'AVAILABLE';
  validSamples: number;
  rejectedSamples: number;
  minimumSamples: number;
  meanAccuracy: number | null;
  meanConfidence: number | null;
  calibrationGap: number | null;
  samplesByType: Record<string, number>;
  provenance: 'POST_PREDICTION_VERIFICATION';
  generatedAt: string;
}

export type PredictionType =
  | 'FTP_PREDICTION'
  | 'FATIGUE_PREDICTION'
  | 'TRAINING_TYPE_RECOMMENDATION'
  | 'PERFORMANCE_TREND'
  | 'OVERTRAINING_RISK'
  | 'RACE_READINESS'
  | 'TRAINING_COACH_SUMMARY';

export interface AiNoteAskRequest {
  question: string;
}

export interface AiNoteAskResponse {
  answer: string;
  modelId: string;
  providerName: string;
}

/** Preferred language of AI-generated text (`/v2/ai/settings`). */
export type AiSettings = components['schemas']['AiSettingsDto'];
export type AiLanguage = 'pl' | 'en';
export type AiCoachingStyle = 'BALANCED_ADVISOR' | 'CONSERVATIVE_SCIENTIST' | 'AGGRESSIVE_COACH';
/** Partial update — a missing field keeps its saved value. */
export interface AiSettingsUpdate {
  language?: AiLanguage;
  coachingStyle?: AiCoachingStyle;
}
