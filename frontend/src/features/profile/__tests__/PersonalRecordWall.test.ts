import { describe, expect, it } from 'vitest';

import type { PersonalRecord } from '@/hooks/usePersonalRecords';

import { currentBests } from '../components/PersonalRecordWall';


const record = (id: string, recordType: string, recordValue: number) => ({ id, recordType, recordValue }) as PersonalRecord;

describe('currentBests', () => {
  it('keeps the highest value of each record type, not its superseded history', () => {
    const bests = currentBests([
      record('a', 'BEST_5S_POWER', 900), record('b', 'BEST_1MIN_POWER', 500), record('c', 'BEST_5S_POWER', 850),
    ]);
    expect(bests.map((r) => r.id).sort()).toEqual(['a', 'b']);
  });
});
