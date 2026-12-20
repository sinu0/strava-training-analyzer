import { describe, expect, it } from 'vitest';

import { trainingContext, weeklyReview } from '@/storybook/fixtures/plan';

import { buildReviewModel, canAddConstraint, setDayMinutes, weeklyMinutes } from '../contextModel';

describe('context model', () => {
  it('sums the week and treats unknown days as 0', () => {
    expect(weeklyMinutes(trainingContext.availableMinutes)).toBe(495);
    expect(weeklyMinutes({})).toBe(0);
  });

  it('removes a cleared day instead of storing 0', () => {
    expect(setDayMinutes({ MONDAY: 30 }, 'MONDAY', '')).toEqual({});
    expect(setDayMinutes({}, 'TUESDAY', '0')).toEqual({ TUESDAY: 0 });
  });

  it('accepts only a complete, ordered, new constraint', () => {
    const draft = { from: '2026-12-01', to: '2026-12-03', type: 'BLOCKED' as const, note: '' };
    expect(canAddConstraint(draft, [])).toBe(true);
    expect(canAddConstraint({ ...draft, to: '' }, [])).toBe(false);
    expect(canAddConstraint({ ...draft, from: '2026-12-04' }, [])).toBe(false);
    expect(canAddConstraint(draft, [draft])).toBe(false);
    expect(canAddConstraint(draft, [{ ...draft, type: 'RETURN_TO_TRAINING' }])).toBe(true);
  });
});

describe('buildReviewModel', () => {
  it('formats the week, sessions, minutes and RPE', () => {
    expect(buildReviewModel(weeklyReview, 'pl-PL')).toMatchObject({
      from: '2 lis', to: '8 lis', sessions: '4 / 4', minutes: '372 / 345', rpe: '5,6', activities: 5, feedbackCount: 5,
    });
  });

  it('keeps missing minutes and RPE as no data, never 0', () => {
    const model = buildReviewModel({ ...weeklyReview, actualMinutes: undefined, averageRpe: undefined }, 'en-GB');
    expect(model.minutes).toBeNull();
    expect(model.rpe).toBeNull();
  });
});
