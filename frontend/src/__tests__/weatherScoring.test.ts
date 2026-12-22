import { afterEach, describe, expect, it } from 'vitest';

import { setRuntimeLanguage } from '@/i18n/runtime';
import { toWeatherData, type WeatherData, type WeatherGradient } from '@/types/analytics';
import {
  adaptWeatherGradientForProfile,
  buildWeatherComparison,
  buildWeatherDecision,
  defaultWeatherScoringProfile,
} from '@/utils/weatherScoring';

const rawCurrent: WeatherData = {
  temperature: 18,
  windSpeed: 12,
  precipitation: 0,
  weatherCode: 1,
  weatherDescription: 'Słonecznie',
  outdoorScore: 80,
  warnings: [],
};

const rawGradient: WeatherGradient = {
  locationName: 'Kliknięty punkt',
  current: rawCurrent,
  days: [
    {
      date: '2026-04-27',
      dailyScore: 0,
      bestWindowStart: '00:00',
      bestWindowEnd: '00:00',
      bestWindowScore: 0,
      tempMin: 10,
      tempMax: 19,
      precipitationSum: 0,
      windSpeedMax: 18,
      weatherCode: 1,
      weatherDescription: 'Słonecznie',
      hourlyScores: [
        { hour: '08:00', score: 0, temperature: 14, windSpeed: 9, precipitation: 0, weatherCode: 1 },
        { hour: '09:00', score: 0, temperature: 16, windSpeed: 10, precipitation: 0, weatherCode: 1 },
        { hour: '10:00', score: 0, temperature: 18, windSpeed: 12, precipitation: 0, weatherCode: 1 },
        { hour: '11:00', score: 0, temperature: 19, windSpeed: 17, precipitation: 0, weatherCode: 1 },
      ],
    },
  ],
};

describe('weatherScoring', () => {
  it('recomputes best windows using the active profile', () => {
    const adjusted = adaptWeatherGradientForProfile(rawGradient, {
      ...defaultWeatherScoringProfile,
      comfortableWindMax: 10,
      riskyWindMax: 14,
    });

    expect(adjusted.days[0]?.bestWindowStart).toBe('08:00');
    expect(adjusted.days[0]?.bestWindowEnd).toBe('10:00');
    expect(adjusted.days[0]?.bestWindowScore).toBeGreaterThan(0);
  });

  it("does not offer today's hours that are already over as the best window", () => {
    const profile = { ...defaultWeatherScoringProfile, comfortableWindMax: 10, riskyWindMax: 14 };
    // 27 April at 10:15 local time: 08–10 is gone, the window starts at 10:00
    const adjusted = adaptWeatherGradientForProfile(rawGradient, profile, new Date(2026, 3, 27, 10, 15));

    expect(adjusted.days[0]?.bestWindowStart).toBe('10:00');
  });

  it('builds a wait recommendation when the current hour is worse than the best window', () => {
    const adjusted = adaptWeatherGradientForProfile(
      {
        ...rawGradient,
        current: {
          ...rawCurrent,
          windSpeed: 18,
          weatherCode: 45,
          weatherDescription: 'Mgła',
        },
      },
      {
        ...defaultWeatherScoringProfile,
        comfortableWindMax: 9,
        riskyWindMax: 11,
      },
    );

    const decision = buildWeatherDecision(adjusted);

    expect(decision.variant).toBe('wait');
    expect(decision.title).toContain('Poczekaj');
    // the window has started: nothing to wait for
    expect(buildWeatherDecision(adjusted, 8)).toMatchObject({ variant: 'ride-now', title: 'Jedź teraz' });
  });
});

describe('weather without current numbers', () => {
  it('a failed fetch is no weather, not 0 °C', () => {
    expect(toWeatherData({ weatherDescription: 'Brak danych pogodowych', warnings: ['Nie udało się pobrać danych pogodowych'] })).toBeNull();
    expect(toWeatherData(rawCurrent)).toBe(rawCurrent);
  });

  it('makes no "score 0" claim when neither a window nor current weather is known', () => {
    const decision = buildWeatherDecision({ ...rawGradient, current: null, days: [] });
    expect(decision.variant).toBe('indoor');
    expect(decision.detail).not.toMatch(/0\/100/);
  });

  it('decides from the forecast and skips the comparison when current weather is missing', () => {
    const noCurrent = { ...rawGradient, current: null };
    expect(adaptWeatherGradientForProfile(noCurrent, defaultWeatherScoringProfile).current).toBeNull();
    expect(buildWeatherDecision(noCurrent).variant).not.toBe('ride-now');
    expect(buildWeatherComparison(noCurrent, rawGradient)).toBeNull();
  });
});

describe('buildWeatherComparison', () => {
  afterEach(() => setRuntimeLanguage('pl'));

  it('uses the singular for a one-point gap in English', () => {
    setRuntimeLanguage('en');
    const at = (score: number, locationName: string) => ({ ...rawGradient, locationName, current: { ...rawCurrent, outdoorScore: score } });
    expect(buildWeatherComparison(at(79, 'Here'), at(80, 'Kraków'))).toBe('It is harder here than in Kraków by 1 pt.');
    expect(buildWeatherComparison(at(83, 'Here'), at(80, 'Kraków'))).toBe('It is better here than in Kraków by 3 pts.');
  });
});
