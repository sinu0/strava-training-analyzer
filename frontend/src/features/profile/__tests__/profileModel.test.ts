import { describe, expect, it } from 'vitest';

import { profileMessages } from '@/features/profile/messages';
import { buildProfileModel } from '@/features/profile/profileModel';
import { athleteProfile, ftpProgress, newAthleteProfile, readiness, weeklySummaries } from '@/storybook/fixtures/profileScreens';
import type { WeeklySummary } from '@/types/analytics';

const t = profileMessages.t;

describe('buildProfileModel', () => {
  it('maps identity, key numbers and thresholds', () => {
    const model = buildProfileModel({ profile: athleteProfile, ftpProgress, weekly: weeklySummaries, readiness, t, locale: 'pl-PL' });

    expect(model).toMatchObject({ name: 'Kamil Nowak', initials: 'KN', strava: { connected: true, label: 'Strava połączona' }, since: 'w aplikacji od 2023' });
    expect(model.hero.find((f) => f.key === 'wkg')).toMatchObject({ value: '3,42', unit: 'W/kg' });
    expect(model.thresholds.map((row) => [row.key, row.value])).toEqual([
      ['ftp', '265 W'], ['weight', '77.4 kg'], ['lthr', '168 bpm'], ['hrMax', '188 bpm'],
    ]);
  });

  it('counts the streak from the newest week until the first week without a ride', () => {
    const week = (activityCount: number) => ({ ...weeklySummaries[0]!, activityCount }) as WeeklySummary;
    const model = buildProfileModel({ profile: athleteProfile, weekly: [week(3), week(1), week(0), week(4)], t, locale: 'pl-PL' });

    expect(model.streak).toBe(2);
    expect(model.lead).toBe('2 tygodnie z rzędu na rowerze — trzymasz rytm.');
    expect(model.hero.find((f) => f.key === 'streak')?.value).toBe('2');
    // the running week is still empty on Monday: the streak holds
    expect(buildProfileModel({ profile: athleteProfile, weekly: [week(0), week(1), week(2), week(0)], t, locale: 'pl-PL' }).streak).toBe(2);
    expect(buildProfileModel({ profile: athleteProfile, weekly: [week(0), week(0)], t, locale: 'pl-PL' }).lead).toMatch(/progi są gotowe/);
  });

  it('keeps missing numbers missing for a new athlete and falls back to the FTP estimate', () => {
    const model = buildProfileModel({ profile: newAthleteProfile, ftpProgress: { ...ftpProgress, currentFtp: 240 }, weekly: [], t, locale: 'pl-PL' });

    expect(model.strava.connected).toBe(false);
    expect(model.lead).toBe(t('page.verdictEmpty'));
    expect(model.hero.map((f) => f.value)).toEqual([null, null, null, null]);
    expect(model.thresholds.find((row) => row.key === 'ftp')).toMatchObject({ value: '240 W', current: 240 });
    expect(model.thresholds.find((row) => row.key === 'lthr')?.value).toBeNull();
  });

  it('offers the power-curve estimate as a suggestion next to the profile FTP, never as the FTP', () => {
    const model = buildProfileModel({ profile: newAthleteProfile, ftpProgress: { ...ftpProgress, currentFtp: 230, estimatedFtp: 244 }, weekly: [], t, locale: 'pl-PL' });
    const ftpRow = model.thresholds.find((row) => row.key === 'ftp');
    expect(ftpRow?.description).toBe('Szacunek z krzywej mocy (90 dni): 244 W — wpisz w profilu, jeśli się zgadza');
    expect(ftpRow?.value).not.toBe('244 W');
  });
});
