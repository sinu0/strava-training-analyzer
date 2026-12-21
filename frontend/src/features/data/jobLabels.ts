import { localized } from '@/i18n';

import { dataJobsMessages } from './messages';

import type { ProcessingJob } from './useDataJobs';

/** By import mode; other jobs by type. */
const JOB_LABELS: Record<string, string> = localized({
  pl: {
    RECENT: 'Import ostatnich',
    FULL: 'Pełny import',
    POWER_PROVENANCE: 'Źródło mocy',
    ACTIVITY_METADATA: 'Dane aktywności ze Stravy',
    PHOTOS: 'Zdjęcia aktywności',
    STREAMS: 'Strumienie aktywności',
    RECALCULATION: 'Przeliczenie metryk',
    FORM_MODEL: 'Model formy dnia',
  },
  en: {
    RECENT: 'Recent import',
    FULL: 'Full import',
    POWER_PROVENANCE: 'Power source',
    ACTIVITY_METADATA: 'Activity details from Strava',
    PHOTOS: 'Activity photos',
    STREAMS: 'Activity streams',
    RECALCULATION: 'Metric recalculation',
    FORM_MODEL: 'Day-form model',
  },
});

const STAGE_LABELS: Record<string, string> = localized({
  pl: {
    QUEUED: 'oczekiwanie',
    FETCH_SUMMARY: 'pobieranie listy aktywności',
    FETCH_DETAIL: 'pobieranie szczegółów aktywności',
    REFRESH_PROVENANCE: 'uzupełnianie źródła mocy',
    REFRESH_METADATA: 'uzupełnianie danych aktywności',
    REFRESH_PHOTOS: 'pobieranie zdjęć',
    REFRESH_STREAMS: 'pobieranie strumieni',
    STORE_ACTIVITY: 'zapisywanie aktywności',
    CALCULATE_METRICS: 'liczenie metryk',
    UPDATE_DAILY: 'przeliczanie obciążenia dziennego',
    DERIVE_INSIGHTS: 'rekordy i wnioski',
    ASSESS_QUALITY: 'ocena czujników',
    BUILD_FEATURES: 'przygotowanie danych',
    TRAIN_SCORE: 'uczenie i ocena',
    PERSIST: 'zapisywanie wyników',
    HR_MODEL: 'model tętna',
    COMPLETE: 'gotowe',
  },
  en: {
    QUEUED: 'waiting',
    FETCH_SUMMARY: 'fetching the activity list',
    FETCH_DETAIL: 'fetching activity details',
    REFRESH_PROVENANCE: 'filling in the power source',
    REFRESH_METADATA: 'filling in activity details',
    REFRESH_PHOTOS: 'fetching photos',
    REFRESH_STREAMS: 'fetching streams',
    STORE_ACTIVITY: 'storing activities',
    CALCULATE_METRICS: 'calculating metrics',
    UPDATE_DAILY: 'rebuilding the daily load',
    DERIVE_INSIGHTS: 'records and insights',
    ASSESS_QUALITY: 'checking sensors',
    BUILD_FEATURES: 'preparing data',
    TRAIN_SCORE: 'training and scoring',
    PERSIST: 'storing results',
    HR_MODEL: 'heart-rate model',
    COMPLETE: 'done',
  },
});

/** Texts the backend writes itself; anything else (a Strava or database error) is shown as it came. */
const KNOWN_ERRORS = [
  { pattern: /^Job interrupted by application restart/, key: 'job.errors.interrupted' },
  { pattern: /^(?<count>\d+) activities failed/, key: 'job.errors.activitiesFailed' },
  { pattern: /^Daily metrics rebuild failed: (?<cause>.*)/, key: 'job.errors.dailyRebuild' },
] as const;

export function jobLabel(job: ProcessingJob): string {
  const key = job.jobType === 'IMPORT' ? job.mode : job.jobType;
  return JOB_LABELS[key] ?? key;
}

export function stageLabel(stage: string): string {
  return STAGE_LABELS[stage] ?? stage;
}

export function jobErrorText(message: string): string {
  for (const { pattern, key } of KNOWN_ERRORS) {
    const match = pattern.exec(message);
    if (match) return dataJobsMessages.t(key, match.groups);
  }
  return message;
}
