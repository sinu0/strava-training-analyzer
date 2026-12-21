import { describe, expect, it } from 'vitest';

import { isUnchecked } from '../sensorFormat';

describe('isUnchecked', () => {
  it('reads the default TRUSTED of a ride without a verdict as not checked', () => {
    expect(isUnchecked({ trust: 'TRUSTED', streamVerdict: null, override: null })).toBe(true);
  });

  it('keeps a checked, overridden or period-marked ride as it is', () => {
    expect(isUnchecked({ trust: 'TRUSTED', streamVerdict: 'OK', override: null })).toBe(false);
    expect(isUnchecked({ trust: 'TRUSTED', streamVerdict: null, override: 'TRUSTED' })).toBe(false);
    expect(isUnchecked({ trust: 'SUSPECT', streamVerdict: null, override: null })).toBe(false);
  });
});
