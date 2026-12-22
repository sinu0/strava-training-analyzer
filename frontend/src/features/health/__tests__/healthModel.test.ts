import { describe, expect, it } from 'vitest';

import { buildHealthModel } from '@/features/health/healthModel';
import { healthMessages } from '@/features/health/messages';
import { emptyHealthOverview, healthOverview, healthTimeline, recoveryStatus, unknownRecovery } from '@/storybook/fixtures/health';

const t = healthMessages.t;

describe('buildHealthModel', () => {
  it('maps overview, timeline and recovery: values with units, trend arrows, three tabs with data', () => {
    const model = buildHealthModel({ overview: healthOverview(), timeline: healthTimeline(), recovery: recoveryStatus, t, locale: 'pl-PL' });

    expect(model.lead).toBe(recoveryStatus.description);
    expect(model.recovery).toMatchObject({ score: 78, level: 'Dobra regeneracja', alerts: [] });
    expect(model.metrics.map((m) => [m.key, m.value, m.trend])).toEqual([
      ['hrv', '66 ms', 'up'], ['rhr', '47 bpm', 'down'], ['sleepScore', '81', null], ['sleepDuration', '7h 6m', null],
      ['bodyBattery', String(healthOverview().latest?.bodyBattery), null], ['stress', '24', null],
    ]);
    expect(Object.values(model.tabs).every((tab) => tab.hasData)).toBe(true);
    const [hrv] = model.tabs.heart.charts;
    expect(hrv).toMatchObject({ key: 'hrv', unit: 'ms', reference: { value: 62 } });
    expect(hrv!.data).toHaveLength(31);
    const stages = model.tabs.sleep.charts[1]!;
    expect(stages.kind).toBe('bars');
    expect(stages.series[stages.series.length - 1]).toMatchObject({ key: 'awake', muted: true });
  });

  it('keeps a missing sleep stage null so the chart shows a gap, not 0 h', () => {
    const [day] = healthTimeline();
    const model = buildHealthModel({ overview: healthOverview(), timeline: [{ ...day!, deepSleepSeconds: 3600, remSleepSeconds: null }], recovery: recoveryStatus, t, locale: 'pl-PL' });
    expect(model.tabs.sleep.charts[1]!.data[0]).toMatchObject({ deep: 1, rem: null });
  });

  it('keeps an unknown recovery unscored and marks every tab empty without data', () => {
    const model = buildHealthModel({ overview: emptyHealthOverview, timeline: [], recovery: unknownRecovery, t, locale: 'pl-PL' });

    expect(model.recovery.score).toBeNull();
    expect(model.recovery.description).toBe('Wpisz przez kilka dni tętno spoczynkowe lub HRV, a zobaczysz ocenę regeneracji.');
    expect(model.metrics.every((m) => m.value == null)).toBe(true);
    expect(Object.values(model.tabs).some((tab) => tab.hasData)).toBe(false);
  });

  it('falls back to the default subtitle and level before the data arrives', () => {
    const model = buildHealthModel({ t, locale: 'pl-PL' });
    expect(model.lead).toBe(healthMessages.t('subtitle'));
    expect(model.recovery.level).toBe('Brak danych');
    expect(model.metrics).toEqual([]);
  });
});
