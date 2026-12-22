import { describe, expect, it } from 'vitest';

import type { PersonalRecord } from '@/hooks/usePersonalRecords';

import { currentBests, recordValueText } from '../components/PersonalRecordWall';


const record = (id: string, recordType: string, recordValue: number) => ({ id, recordType, recordValue }) as PersonalRecord;

describe('currentBests', () => {
  it('keeps the highest value of each record type, not its superseded history', () => {
    const bests = currentBests([
      record('a', 'BEST_5S_POWER', 900), record('b', 'BEST_1MIN_POWER', 500), record('c', 'BEST_5S_POWER', 850),
    ]);
    expect(bests.map((r) => r.id).sort()).toEqual(['a', 'b']);
  });
});

describe('recordValueText', () => {
  it('shows times as a duration, climbing in whole metres and decimals with a comma in Polish', () => {
    const text = (type: string, value: number) => recordValueText(record('x', type, value));
    expect(text('LONGEST_DURATION', 307.6)).toBe('5 h 08 min');
    expect(text('LONGEST_RIDE', 120.9)).toBe('120,9 km');
    expect(text('MOST_ELEVATION_SINGLE', 1268.8)).toBe('1269 m');
    expect(text('BEST_1MIN_POWER', 441.2)).toBe('441 W');
    expect(text('LONGEST_STREAK_DAYS', 6)).toBe('6 dni');
  });
});
