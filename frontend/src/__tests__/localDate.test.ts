import { describe, expect, it } from 'vitest';

import { localDate, parseLocalDate } from '@/utils/localDate';

describe('calendar dates', () => {
  it('preserves local midnight instead of converting it to the previous UTC day', () => {
    expect(localDate(new Date(2026, 8, 5, 0, 1))).toBe('2026-09-05');
  });
});

describe('parseLocalDate', () => {
  it('is the local calendar day at noon', () => {
    const date = parseLocalDate('2026-03-29');
    expect([date.getFullYear(), date.getMonth(), date.getDate(), date.getHours()]).toEqual([2026, 2, 29, 12]);
    expect(localDate(date)).toBe('2026-03-29');
  });
});
