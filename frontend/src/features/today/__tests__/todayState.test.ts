import { describe, expect, it } from 'vitest';

import { breakWeeks, readinessBand, toProfileSegments } from '../todayState';

describe('breakWeeks', () => {
  it('is null without a last ride (new user, not a break)', () => {
    expect(breakWeeks('2026-11-11', null)).toBeNull();
  });

  it('is null while the last ride is less than two weeks old', () => {
    expect(breakWeeks('2026-11-11', '2026-11-10T15:20:00Z')).toBeNull();
    expect(breakWeeks('2026-11-11', '2026-10-29T07:00:00Z')).toBeNull();
  });

  it('counts whole weeks once the gap reaches two weeks', () => {
    expect(breakWeeks('2026-11-11', '2026-10-28T07:00:00Z')).toBe(2);
    expect(breakWeeks('2026-11-11', '2026-09-06T08:00:00Z')).toBe(9);
  });
});

describe('readinessBand', () => {
  it('has no band without a score', () => {
    expect(readinessBand(null)).toBeNull();
    expect(readinessBand(undefined)).toBeNull();
  });

  it('maps the score to good / moderate / low', () => {
    expect(readinessBand(78)).toBe('good');
    expect(readinessBand(70)).toBe('good');
    expect(readinessBand(55)).toBe('moderate');
    expect(readinessBand(49)).toBe('low');
  });
});

describe('toProfileSegments', () => {
  it('expands intervals and colours each block by its power zone', () => {
    expect(toProfileSegments([
      { type: 'warmup', durationSec: 600, powerPctFtpLow: 50, powerPctFtpHigh: 70 },
      { type: 'interval', repeat: 2, onDurationSec: 1200, onPowerPctFtpLow: 88, onPowerPctFtpHigh: 92, offDurationSec: 300, offPowerPctFtpLow: 55, offPowerPctFtpHigh: 55 },
    ])).toEqual([
      { durationSec: 600, level: 60, zone: 'Z2' },
      { durationSec: 1200, level: 90, zone: 'Z3' },
      { durationSec: 300, level: 55, zone: 'Z1' },
      { durationSec: 1200, level: 90, zone: 'Z3' },
      { durationSec: 300, level: 55, zone: 'Z1' },
    ]);
  });

  it('drops zero-length steps (open or lap-button durations)', () => {
    expect(toProfileSegments([{ type: 'freeRide', durationType: 'OPEN' }])).toEqual([]);
  });
});
