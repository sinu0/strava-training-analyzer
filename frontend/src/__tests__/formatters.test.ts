import { describe, it, expect } from 'vitest';

import {
  formatDuration,
  formatDistance,
  formatPower,
  formatDate,
  formatNumber,
} from '../utils/formatters';

describe('formatDuration', () => {
  it('formats seconds only', () => {
    expect(formatDuration(45)).toBe('45s');
  });
  it('formats minutes and seconds', () => {
    expect(formatDuration(125)).toBe('2m 5s');
  });
  it('formats hours and minutes', () => {
    expect(formatDuration(3725)).toBe('1h 2m');
  });
  it('gives a dash for missing values', () => {
    expect(formatDuration(null)).toBe('—');
    expect(formatDuration(undefined, 'clock')).toBe('—');
    expect(formatDuration(Number.NaN, 'long')).toBe('—');
  });

  // [style, 0 s, 45 s, 3600 s, 3725 s, 90000 s (25 h)]
  it.each([
    ['hms', '0s', '45s', '1h 0m', '1h 2m', '25h 0m'],
    ['hmin', '0 min', '0 min', '1h 0min', '1h 2min', '25h 0min'],
    ['tight', '0min', '0min', '1h', '1h 2min', '25h'],
    ['long', '0 s', '45 s', '1 h 0 min', '1 h 2 min', '25 h 0 min'],
    ['clock', '0:00', '0:45', '1:00:00', '1:02:05', '25:00:00'],
    ['clockHms', '0:00:00', '0:00:45', '1:00:00', '1:02:05', '25:00:00'],
    ['clockHm', '0:00', '0:00', '1:00', '1:02', '25:00'],
    ['clockMs', '0:00', '0:45', '60:00', '62:05', '1500:00'],
    ['countdown', '00:00', '00:45', '1:00:00', '1:02:05', '25:00:00'],
    ['tick', '0 s', '45 s', '1 h', '1.0347222222222223 h', '25 h'],
    ['tickMin', '0 s', '45 s', '60 min', '62.083333333333336 min', '1500 min'],
  ] as const)('%s style', (style, zero, secs, hour, hourPlus, day) => {
    expect([0, 45, 3600, 3725, 90000].map((v) => formatDuration(v, style))).toEqual([zero, secs, hour, hourPlus, day]);
  });

  it('rounds minutes in the long style and clamps countdowns at zero', () => {
    expect(formatDuration(3900 - 31, 'long')).toBe('1 h 4 min');
    expect(formatDuration(-5, 'countdown')).toBe('00:00');
  });
});

describe('formatDistance', () => {
  it('formats meters for short distances', () => {
    expect(formatDistance(500)).toBe('500 m');
  });
  it('formats km for long distances', () => {
    expect(formatDistance(10500)).toBe('10.5 km');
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

describe('formatNumber', () => {
  it('formats with default 1 decimal', () => {
    expect(formatNumber(3.456)).toBe('3.5');
  });
  it('formats with custom decimals', () => {
    expect(formatNumber(3.456, 2)).toBe('3.46');
  });
});
