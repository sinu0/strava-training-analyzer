import { describe, expect, it } from 'vitest';

import { outOfRange } from '../HealthView';

const field = (value: string) => ({ key: 'restingHr', label: 'HR', value, onChange: () => undefined, min: 25, max: 150 });

describe('outOfRange', () => {
  it('leaves an empty field alone and flags values the backend rejects', () => {
    expect(outOfRange(field(''))).toBe(false);
    expect(outOfRange(field('48'))).toBe(false);
    expect(outOfRange(field('0'))).toBe(true);
    expect(outOfRange(field('190'))).toBe(true);
  });
});
