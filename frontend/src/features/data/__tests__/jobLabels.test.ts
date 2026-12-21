import { describe, expect, it } from 'vitest';

import { completedImportJob } from '@/storybook/fixtures/data';

import { jobErrorText, jobLabel, stageLabel } from '../jobLabels';

describe('job labels', () => {
  it('names an import by its mode and any other job by its type', () => {
    expect(jobLabel({ ...completedImportJob, mode: 'PHOTOS' })).toBe('Zdjęcia aktywności');
    expect(jobLabel({ ...completedImportJob, jobType: 'RECALCULATION', mode: 'ALL' })).toBe('Przeliczenie metryk');
  });

  it('translates a stage and keeps an unknown one readable', () => {
    expect(stageLabel('REFRESH_METADATA')).toBe('uzupełnianie danych aktywności');
    expect(stageLabel('NEW_STAGE')).toBe('NEW_STAGE');
  });

  it('translates the texts the backend writes and shows any other error as it came', () => {
    expect(jobErrorText('3 activities failed (see the log)')).toBe('Nieudane aktywności: 3 (szczegóły w logu).');
    expect(jobErrorText('Daily metrics rebuild failed: db down')).toBe('Nie udało się przeliczyć metryk dziennych: db down');
    expect(jobErrorText('Job interrupted by application restart; it can be safely retried')).toContain('restart aplikacji');
    expect(jobErrorText('Strava 503')).toBe('Strava 503');
  });
});
