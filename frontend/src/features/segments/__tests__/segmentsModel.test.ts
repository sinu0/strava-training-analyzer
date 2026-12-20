import { describe, expect, it } from 'vitest';

import type { SegmentSummary } from '@/types/segments';

import { readSegmentParams, toSegmentFilters, toSegmentRows } from '../segmentsModel';

const segment: SegmentSummary = {
  id: 7, name: 'Podjazd Przegorzały', distanceM: 1420, averageGrade: 6.08, city: 'Kraków', localFavorite: true,
  effortCount: 38, bestElapsedTimeSec: 262,
};

describe('segment list URL state', () => {
  it('defaults to the recent sort and no filters', () => {
    const params = readSegmentParams(new URLSearchParams());
    expect(params).toEqual({ query: '', favorite: false, distance: 'all', climbs: false, sort: 'recent', page: 0 });
    expect(JSON.parse(JSON.stringify(toSegmentFilters(params)))).toEqual({ sort: 'recent', page: 0, size: 30 });
  });

  it('maps distance buckets, climbs and favourites onto API filters', () => {
    const read = (query: string) => toSegmentFilters(readSegmentParams(new URLSearchParams(query)));
    expect(read('distance=short')).toMatchObject({ minDistanceM: undefined, maxDistanceM: 1000 });
    expect(read('distance=medium')).toMatchObject({ minDistanceM: 1000, maxDistanceM: 5000 });
    expect(read('distance=long')).toMatchObject({ minDistanceM: 5000, maxDistanceM: undefined });
    expect(read('q=bielany&favorite=true&climbs=true&sort=best&page=2')).toMatchObject({
      q: 'bielany', favorite: true, minAverageGrade: 3, sort: 'best', page: 2,
    });
    expect(read('page=-4').page).toBe(0);
  });
});

describe('toSegmentRows', () => {
  it('formats a segment for the table', () => {
    expect(toSegmentRows([segment], 'pl-PL')[0]).toEqual({
      id: 7, to: '/segments/7', name: 'Podjazd Przegorzały', city: 'Kraków', attempts: 38, distance: '1,42 km', grade: '6,1%',
      best: '4:22', favorite: true,
    });
  });

  it('leaves missing figures empty', () => {
    const [row] = toSegmentRows([{ ...segment, distanceM: null, averageGrade: undefined, city: '', bestElapsedTimeSec: null }], 'en-GB');
    expect(row).toMatchObject({ city: null, distance: null, grade: null, best: null });
  });
});
