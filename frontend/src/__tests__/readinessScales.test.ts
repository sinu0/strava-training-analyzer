import { describe, expect, it } from 'vitest';

import { READINESS_SCALES, getReadinessScale } from '@/utils/readinessScales';

describe('readinessScales', () => {
  it('has 9 readiness levels', () => {
    expect(READINESS_SCALES).toHaveLength(9);
  });

  it('scales are ordered by min descending', () => {
    for (let i = 1; i < READINESS_SCALES.length; i++) {
      expect(READINESS_SCALES[i]!.min).toBeLessThan(READINESS_SCALES[i - 1]!.min);
    }
  });

  it('getReadinessScale returns full scale object', () => {
    const scale = getReadinessScale(90);
    expect(scale.image).toBe('rested');
    expect(scale.emoji).toBe('🌟');
    expect(scale.level).toBe('wypoczęty');
  });
});
