import { afterEach, describe, expect, it } from 'vitest';

import { setRuntimeLanguage } from '@/i18n/runtime';

import { formatRoutingNotice, formatRoutingProfile, routePlannerControlsMessages } from '../messages';

const { t } = routePlannerControlsMessages;

afterEach(() => setRuntimeLanguage('pl'));

describe('formatRoutingProfile', () => {
  it('labels Valhalla profiles, the -shortest variant and alternatives', () => {
    expect(formatRoutingProfile('road', t)).toBe('Szosowo');
    expect(formatRoutingProfile('hybrid#1', t)).toBe('Uniwersalnie');
    expect(formatRoutingProfile('mountain-shortest#2', t)).toBe('Terenowo, najkrócej');
  });

  it('keeps BRouter labels and strips the alternative suffix', () => {
    expect(formatRoutingProfile('safety#1', t)).toBe('Spokojniej / ścieżki');
    expect(formatRoutingProfile('shortest', t)).toBe('Najkrócej');
    expect(formatRoutingProfile('saved-route', t)).toBe('Zapisana trasa');
  });

  it('shows unknown profiles raw', () => {
    expect(formatRoutingProfile('fastbike#1', t)).toBe('fastbike#1');
    expect(formatRoutingProfile('constructor', t)).toBe('constructor');
  });

  it('translates to English', () => {
    setRuntimeLanguage('en');
    expect(formatRoutingProfile('road-shortest', t)).toBe('Road, shortest');
  });
});

describe('formatRoutingNotice', () => {
  it('translates known codes and keeps free text', () => {
    expect(formatRoutingNotice('STRAIGHT_LINE', t)).toBe(
      'Żaden silnik routingu nie odpowiedział — pokazano prostą linię między punktami.',
    );
    expect(formatRoutingNotice('Stara notka', t)).toBe('Stara notka');
    setRuntimeLanguage('en');
    expect(formatRoutingNotice('ENGINE_FALLBACK', t)).toBe('Local routing did not respond — a fallback engine was used.');
  });
});
