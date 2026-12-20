import { describe, expect, it } from 'vitest';

import { segmentsMessages } from '@/features/segments/messages';
import { buildSegmentDetailModel, clock, toggleEffort } from '@/features/segments/segmentDetailModel';
import { segmentDetail } from '@/storybook/fixtures/segmentsScreens';

const build = (detail = segmentDetail) => buildSegmentDetailModel({ detail, t: segmentsMessages.t, locale: 'pl-PL' });

describe('buildSegmentDetailModel', () => {
  it('formats the key numbers with units and marks the best time', () => {
    const model = build();
    expect(model.title).toBe('Podjazd Przegorzały');
    expect(model.subtitle).toBe('Kraków · Polska');
    expect(model.keyNumbers.map((k) => k.value)).toEqual(['1,42 km', '4:22', '38', '6,1 %', '87 m']);
    expect(model.keyNumbers.find((k) => k.primary)?.key).toBe('best');
    expect(model.partialRecords).toBe(false);
  });

  it('falls back to the default subtitle and empty values', () => {
    const model = build({
      ...segmentDetail,
      personalBestConfirmed: false,
      segment: { ...segmentDetail.segment, city: null, country: null, distanceM: null, averageGrade: null, elevationLowM: null, bestElapsedTimeSec: null },
      efforts: [{ ...segmentDetail.efforts[0]!, elapsedTimeSec: null, averagePowerW: null, activityName: null, personalRank: 5 }],
    });
    expect(model.subtitle).toBe(segmentsMessages.t('detail.defaultSubtitle'));
    expect(model.keyNumbers.map((k) => k.value)).toEqual([null, null, '38', null, null]);
    expect(model.partialRecords).toBe(true);
    expect(model.hasProgress).toBe(false);
    expect(model.efforts[0]).toMatchObject({ time: null, power: null, activity: null, trophy: null });
  });

  it('maps efforts to rows linking the ride and naming the podium', () => {
    const [first, , third, fourth] = build().efforts;
    expect(first).toMatchObject({ to: `/activities/${segmentDetail.efforts[0]!.activityId}?tab=segments`, time: '4:22', power: '318 W', hr: '168 bpm', cadence: '82 rpm' });
    expect(first?.trophy).toEqual({ rank: 1, label: 'Złoty puchar — 1. wynik w dostępnych danych' });
    expect(third?.trophy?.label).toBe('Brązowy puchar — 3. wynik w dostępnych danych');
    expect(fourth?.trophy).toBeNull();
  });
});

describe('toggleEffort', () => {
  it('adds up to three efforts', () => {
    expect(toggleEffort(['a'], 'a', 'b')).toEqual({ selected: ['a', 'b'], reference: 'a' });
    expect(toggleEffort(['a', 'b', 'c'], 'a', 'd')).toEqual({ selected: ['a', 'b', 'c'], reference: 'a' });
  });

  it('moves the reference to the first left when it is unticked', () => {
    expect(toggleEffort(['a', 'b'], 'a', 'a')).toEqual({ selected: ['b'], reference: 'b' });
    expect(toggleEffort(['a', 'b'], 'a', 'b')).toEqual({ selected: ['a'], reference: 'a' });
    expect(toggleEffort(['a'], 'a', 'a')).toEqual({ selected: [], reference: undefined });
  });
});

describe('clock', () => {
  it('pads seconds and keeps null', () => {
    expect(clock(65)).toBe('1:05');
    expect(clock(null)).toBeNull();
  });
});
