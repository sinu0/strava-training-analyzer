import { describe, expect, it } from 'vitest';

import { completedImportJob, failedImportJob, retryableImportJob } from '@/storybook/fixtures/data';

import { buildJobModel } from '../dataJobsModel';

const idle = { pending: false, retryPending: false, now: Date.parse('2026-11-11T07:00:00Z') };

describe('buildJobModel', () => {
  it('has no progress, no retry and free actions without a job', () => {
    expect(buildJobModel(undefined, idle)).toEqual({ progress: null, tone: 'primary', busy: false, retry: null, retryAt: null });
  });

  it('hides the bar of a completed job', () => {
    expect(buildJobModel(completedImportJob, idle)).toMatchObject({ progress: null, tone: 'success', busy: false, retry: null });
  });

  it('places the bar by stage and blocks actions while running', () => {
    const model = buildJobModel({ ...completedImportJob, status: 'RUNNING', stage: 'STORE_ACTIVITY' }, idle);
    expect(model.progress).toBe(50);
    expect(model.busy).toBe(true);
  });

  it('places every repair stage at the same point of the bar', () => {
    const progress = (stage: string) => buildJobModel({ ...completedImportJob, status: 'RUNNING', stage }, idle).progress;
    expect(progress('REFRESH_METADATA')).toBe(37.5);
    expect(progress('REFRESH_PHOTOS')).toBe(37.5);
  });

  it('uses the form-model stages and a 4 % floor for an unknown stage', () => {
    expect(buildJobModel({ ...completedImportJob, jobType: 'FORM_MODEL', status: 'RUNNING', stage: 'TRAIN_SCORE' }, idle).progress).toBeCloseTo(400 / 7);
    expect(buildJobModel({ ...completedImportJob, status: 'QUEUED', stage: 'SOMETHING' }, idle).progress).toBe(4);
  });

  it('blocks the manual retry until the automatic retry time passes', () => {
    const ahead = buildJobModel({ ...retryableImportJob, retryAt: '2026-11-11T08:00:00Z' }, idle);
    expect(ahead).toMatchObject({ busy: true, retry: { disabled: true }, retryAt: '2026-11-11T08:00:00Z' });
    const passed = buildJobModel({ ...retryableImportJob, retryAt: '2026-11-11T06:30:00Z' }, idle);
    expect(passed.retry).toEqual({ disabled: false });
  });

  it('offers a retry of a failed import, not of other job types', () => {
    expect(buildJobModel(failedImportJob, idle)).toMatchObject({ tone: 'error', busy: false, retry: { disabled: false } });
    expect(buildJobModel(failedImportJob, { ...idle, pending: true, retryPending: true })).toMatchObject({ busy: true, retry: { disabled: true } });
    expect(buildJobModel({ ...failedImportJob, jobType: 'RECALCULATION' }, idle).retry).toBeNull();
  });
});
