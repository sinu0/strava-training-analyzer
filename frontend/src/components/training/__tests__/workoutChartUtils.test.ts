import { describe, expect, it } from 'vitest';

import { toProfileSegments } from '../workoutChartUtils';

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
  it('expands Z5 intervals with Z1 recoveries', () => {
    const segments = toProfileSegments([
      { type: 'warmup', durationSec: 600, powerPctFtpLow: 50, powerPctFtpHigh: 70 },
      { type: 'interval', repeat: 2, onDurationSec: 300, onPowerPctFtpLow: 105, onPowerPctFtpHigh: 115, offDurationSec: 120, offPowerPctFtpLow: 50, offPowerPctFtpHigh: 50 },
    ]);
    expect(segments).toEqual([
      { durationSec: 600, level: 60, zone: 'Z2' },
      { durationSec: 300, level: 110, zone: 'Z5' },
      { durationSec: 120, level: 50, zone: 'Z1' },
      { durationSec: 300, level: 110, zone: 'Z5' },
      { durationSec: 120, level: 50, zone: 'Z1' },
    ]);
  });

});
