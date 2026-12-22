import { describe, it, expect } from 'vitest';

import {
  dayBoundary,
  dayOf,
  formatDateTime,
  formatDay,
  formatDuration,
  formatDistance,
  formatPower,
  formatDate,
  formatNumber,
} from '../utils/formatters';

describe('formatDuration', () => {
  it('gives a dash for missing values', () => {
    expect(formatDuration(null, 'text')).toBe('—');
    expect(formatDuration(undefined, 'clock')).toBe('—');
    expect(formatDuration(Number.NaN, 'compact')).toBe('—');
  });

  // [style, 0 s, 45 s, 3600 s, 3725 s, 90000 s (25 h)]
  it.each([
    ['clock', '0:00', '0:45', '1:00:00', '1:02:05', '25:00:00'],
    ['text', '0 s', '45 s', '1 h 00 min', '1 h 02 min', '25 h 00 min'],
    ['compact', '0s', '45s', '1h00', '1h02', '25h00'],
  ] as const)('%s style', (style, zero, secs, hour, hourPlus, day) => {
    expect([0, 45, 3600, 3725, 90000].map((v) => formatDuration(v, style))).toEqual([zero, secs, hour, hourPlus, day]);
  });

  it('shows minutes under an hour and rounds them', () => {
    expect(formatDuration(45 * 60, 'text')).toBe('45 min');
    expect(formatDuration(45 * 60, 'compact')).toBe('45m');
    expect(formatDuration(330, 'clock')).toBe('5:30');
    expect(formatDuration(3900 - 31, 'text')).toBe('1 h 04 min');
    expect(formatDuration(3599.9, 'text')).toBe('1 h 00 min');
  });

  it('clamps negatives at zero', () => {
    expect(formatDuration(-5, 'clock')).toBe('0:00');
  });
});

describe('formatDistance', () => {
  it('formats meters for short distances', () => {
    expect(formatDistance(500)).toBe('500 m');
  });
  it('formats km for long distances', () => {
    expect(formatDistance(10500)).toBe('10,5 km');
  });
});

describe('formatPower', () => {
  it('rounds and adds unit', () => {
    expect(formatPower(256.7)).toBe('257 W');
  });
});

describe('formatDate', () => {
  it('formats ISO date to Polish locale', () => {
    const result = formatDate('2024-03-15');
    expect(result).toContain('15');
    expect(result).toContain('03');
    expect(result).toContain('2024');
  });
});

describe('timestamps', () => {
  it("read in the athlete's time zone wherever the browser is", () => {
    expect(formatDateTime('2026-06-15T22:30:00Z', { hour: '2-digit', minute: '2-digit' })).toBe('00:30');
    expect(formatDay('2026-06-15T22:30:00Z')).toBe('16.06.2026');
    expect(dayOf('2026-06-15T22:30:00Z')).toBe('2026-06-16');
  });

  it('keep the day of a plain date', () => {
    expect(dayOf('2026-06-15')).toBe('2026-06-15');
  });
});

describe('formatNumber', () => {
  it('formats with default 1 decimal', () => {
    expect(formatNumber(3.456)).toBe('3.5');
  });
  it('formats with custom decimals', () => {
    expect(formatNumber(3.456, 2)).toBe('3.46');
  });
});

describe('dayBoundary', () => {
  it('covers the whole Warsaw day in summer and in winter', () => {
    expect(dayBoundary('2026-06-16')).toBe('2026-06-15T22:00:00.000Z');
    expect(dayBoundary('2026-06-16', true)).toBe('2026-06-16T21:59:59.000Z');
    expect(dayBoundary('2026-11-10')).toBe('2026-11-09T23:00:00.000Z');
    expect(dayBoundary('2026-11-10', true)).toBe('2026-11-10T22:59:59.000Z');
  });

  it('follows the clock change within one day', () => {
    expect(dayBoundary('2026-03-29')).toBe('2026-03-28T23:00:00.000Z');
    expect(dayBoundary('2026-03-29', true)).toBe('2026-03-29T21:59:59.000Z');
  });

  it('is undefined without a valid date', () => {
    expect(dayBoundary('')).toBeUndefined();
    expect(dayBoundary('abc')).toBeUndefined();
  });
});
