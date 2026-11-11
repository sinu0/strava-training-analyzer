import { describe, expect, it } from 'vitest';

import { breakWeeks, readinessBand } from '../todayState';

describe('breakWeeks', () => {
  it('is null without a last ride (new user, not a break)', () => {
    expect(breakWeeks('2026-11-11', null)).toBeNull();
  });

  it('is null while the last ride is less than two weeks old', () => {
    expect(breakWeeks('2026-11-11', '2026-11-10T15:20:00Z')).toBeNull();
    expect(breakWeeks('2026-11-11', '2026-10-29T07:00:00Z')).toBeNull();
  });

  it('counts whole weeks once the gap reaches two weeks', () => {
    expect(breakWeeks('2026-11-11', '2026-10-28T07:00:00Z')).toBe(2);
    expect(breakWeeks('2026-11-11', '2026-09-06T08:00:00Z')).toBe(9);
  });
});

describe('readinessBand', () => {
  it('has no band without a score', () => {
    expect(readinessBand(null)).toBeNull();
    expect(readinessBand(undefined)).toBeNull();
  });

  it('maps the score to good / moderate / low', () => {
    expect(readinessBand(78)).toBe('good');
    expect(readinessBand(70)).toBe('good');
    expect(readinessBand(55)).toBe('moderate');
    expect(readinessBand(49)).toBe('low');
  });
});
