import { describe, expect, it } from 'vitest';

import { localDate } from '@/utils/localDate';

describe('calendar dates', () => {
  it('preserves local midnight instead of converting it to the previous UTC day', () => {
    expect(localDate(new Date(2026, 8, 5, 0, 1))).toBe('2026-09-05');
  });
});
