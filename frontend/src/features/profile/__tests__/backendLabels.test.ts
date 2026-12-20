import { afterEach, describe, expect, it } from 'vitest';

import { setRuntimeLanguage } from '@/i18n/runtime';

import { achievementText, recordLabel } from '../backendLabels';

describe('backend labels', () => {
  afterEach(() => setRuntimeLanguage('pl'));

  it('names records and achievements in the active language', () => {
    setRuntimeLanguage('en');
    expect(recordLabel({ recordType: 'LONGEST_RIDE', label: 'Najdłuższa jazda', unit: 'km' })).toEqual({ label: 'Longest ride', unit: 'km' });
    expect(achievementText({ id: 'weekly-200km', name: 'Dubeltówka' }).name).toBe('Double century');
    setRuntimeLanguage('pl');
    expect(recordLabel({ recordType: 'LONGEST_STREAK_WEEKS' }).unit).toBe('tyg.');
  });

  it('falls back to the backend text for keys it does not know', () => {
    setRuntimeLanguage('en');
    expect(recordLabel({ recordType: 'NEW_TYPE', label: 'Nowy', unit: 'x' })).toEqual({ label: 'Nowy', unit: 'x' });
    expect(achievementText({ id: 'new-one', name: 'Nowe', description: 'Opis' })).toEqual({ name: 'Nowe', description: 'Opis' });
  });
});
