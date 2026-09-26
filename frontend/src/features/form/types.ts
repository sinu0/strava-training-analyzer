import type { components } from '@/api/generated/schema';

type Schemas = components['schemas'];

export type FormModelStatus = Schemas['FormModelStatusDto'];
export type FormTargetMetrics = Schemas['FormTargetMetricsDto'];
export type FormHistory = Schemas['FormHistoryDto'];
export type DailyForm = Schemas['DailyFormDto'];
export type ActivityFormSummary = Schemas['ActivityFormSummaryDto'];
export type ActivityForm = Schemas['ActivityFormDto'];
export type EffortForm = Schemas['EffortFormDto'];
export type FormValidation = Schemas['FormValidationReport'];

export type FormClass = 'GOOD' | 'NORMAL' | 'BAD' | 'UNKNOWN';
