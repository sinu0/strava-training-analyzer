import { describe, expect, it } from 'vitest';

import { formatMae, formatSignedPct, formTone, toFormClass } from '../formFormat';

describe('formFormat', () => {
  it('maps unknown classes to UNKNOWN', () => {
    expect(toFormClass('GOOD')).toBe('GOOD');
    expect(toFormClass('whatever')).toBe('UNKNOWN');
    expect(toFormClass(undefined)).toBe('UNKNOWN');
  });

  it('uses success for good and error for bad days', () => {
    expect(formTone('GOOD')).toBe('success');
    expect(formTone('BAD')).toBe('error');
    expect(formTone('NORMAL')).toBe('info');
    expect(formTone(null)).toBe('neutral');
  });

  it('formats signed percentages and missing values', () => {
    expect(formatSignedPct(3.2)).toMatch(/^\+3[,.]2%$/);
    expect(formatSignedPct(-1.5)).toMatch(/^-1[,.]5%$/);
    expect(formatSignedPct(0)).toMatch(/^0[,.]0%$/);
    expect(formatSignedPct(null)).toBe('—');
  });

  it('shows model error as an approximate percentage', () => {
    expect(formatMae(0.0431)).toMatch(/^±4[,.]4%$/);
    expect(formatMae(undefined)).toBe('—');
  });
});
