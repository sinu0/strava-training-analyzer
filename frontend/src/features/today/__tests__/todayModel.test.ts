import { describe, expect, it } from 'vitest';

import { fitnessMessages } from '@/features/fitness/messages';
import { forecast, trainingState, untrustedForecast } from '@/storybook/fixtures/fitness';
import { emptyToday, today } from '@/storybook/fixtures/today';
import { weatherGradient } from '@/storybook/fixtures/weather';

import { todayMessages } from '../messages';
import { buildTodayModel, TODAY_BACKDROP } from '../todayModel';

const base = { title: 'Dzisiaj', locale: 'pl-PL', t: todayMessages.t, f: fitnessMessages.t, nextProfile: [], weeklyLoad: [] };
const profile = [{ durationSec: 600, level: 1, zone: 'Z3' as const }];

describe('buildTodayModel', () => {
  it('keeps the trainer button but warns when rest is recommended today', () => {
    const data = { ...today, recommendation: { decision: 'REST' as const }, nextTraining: { ...today.nextTraining!, date: today.asOf } };
    const rest = buildTodayModel({ ...base, data });
    expect(rest.recommendation.primary?.label).toBe('Uruchom na trenażerze');
    expect(rest.recommendation.warning).toBe('Na dziś zalecany jest odpoczynek.');
    expect(buildTodayModel({ ...base, data: today }).recommendation.warning).toBeUndefined();
  });

  it('starts the weather strip with the current hour', () => {
    const model = buildTodayModel({ ...base, data: today, weather: weatherGradient, fromHour: 15 });
    expect(model.weather?.hours.map((h) => h.hour)).toEqual(['16:00', '18:00', '20:00', '22:00']);
  });

  it('has no trend label for an empty weekly load', () => {
    const model = buildTodayModel({ ...base, data: today, readinessScore: 78, trainingState, weather: weatherGradient });
    expect(model.state?.trendLabel).toBeNull();
  });

  it('maps a full day: readiness band, recommendation, last ride, load, next workout and weather', () => {
    const model = buildTodayModel({
      ...base, data: { ...today, nextTraining: { ...today.nextTraining!, date: today.asOf } }, readinessScore: 78, nextProfile: profile,
      trainingState, weeklyLoad: [248, 270, 296], weather: weatherGradient,
    });

    expect(model.title).toBe('Dzisiaj');
    expect(model.dateLabel).toMatch(/11 listopada/);
    expect(model.backdrop).toBe(TODAY_BACKDROP);
    expect(model.readiness).toMatchObject({ score: 78, verdict: { label: 'Dobra', tone: 'success' } });
    expect(model.recommendation.title).toBe('Sweet spot 3×12 min');
    expect(model.recommendation.facts?.map((f) => `${f.value} ${f.unit}`)).toEqual(['75 min', '82 TSS']);
    // the planned workout is today: profile + start on the trainer
    expect(model.recommendation.profile).toBe(profile);
    expect(model.recommendation.primary).toEqual({ label: 'Uruchom na trenażerze', to: '/training/workouts/scheduled-workout-1' });
    expect(model.state?.trend).toEqual([248, 270, 296]);
    expect(model.lastRide?.figures.map((f) => [f.value, f.unit])).toEqual([['52,4', 'km'], ['610', 'm'], ['1 h 52', 'min']]);
    expect(model.load?.figures.map((f) => f.value)).toEqual(['64', '58', '+6']);
    expect(model.load?.verdict).toEqual({ label: 'Świeżość', tone: 'success' });
    expect(model.nextWorkout).toMatchObject({ name: 'Sweet spot 3×12', meta: '75 min  •  82 TSS', profile });
    expect(model.weather?.window).toBe('11:00–15:00');
    expect(model.weather?.hours.map((h) => h.hour)).toEqual(['08:00', '10:00', '12:00', '14:00', '16:00', '18:00']);
    expect(model.weather?.hours.filter((h) => h.selected).map((h) => h.hour)).toEqual(['12:00']);
    // rows only for what has no section of its own
    expect(model.list.map((row) => row.key)).toEqual(['recovery', 'decision']);
    // icons are keys the view maps to components; weather hours carry the icon kind
    expect(model.list.map((row) => row.icon)).toEqual(['recovery', 'decision']);
    expect(model.weather?.hours.every((h) => typeof h.icon === 'string')).toBe(true);
  });

  it('names workout categories in words, not API codes', () => {
    const model = buildTodayModel({
      ...base, readinessScore: 78, trainingState, weather: weatherGradient,
      data: { ...today, recommendation: { ...today.recommendation!, sessionType: 'SWEET_SPOT' }, nextTraining: { ...today.nextTraining!, plannedType: 'ENDURANCE' } },
    });
    expect(model.recommendation?.title).not.toMatch(/_|^[A-Z]+$/);
    expect(model.nextWorkout?.name).not.toBe('ENDURANCE');
  });

  it('maps an empty day: no score, availability first, list rows instead of sections', () => {
    const model = buildTodayModel({ ...base, data: emptyToday, readinessScore: null });

    expect(model.readiness).toMatchObject({ score: null, emptyLabel: 'Brak oceny', verdict: undefined });
    expect(model.lead).toBe('Uzupełnij poranny check-in, aby ocenić gotowość.');
    expect(model.recommendation.title).toBe('Ustaw dostępność');
    expect(model.recommendation.primary).toEqual({ label: 'Ustaw cel i dostępność', to: '/training?tab=context' });
    expect(model.recommendation.secondary).toBeUndefined();
    expect([model.state, model.lastRide, model.load, model.nextWorkout, model.weather]).toEqual([null, null, null, null, null]);
    expect(model.list.map((row) => row.key)).toEqual(['recovery', 'load', 'next', 'weather', 'decision']);
    expect(model.list.map((row) => row.icon)).toEqual(['recovery', 'load', 'next', 'weather', 'decision']);
    expect(model.list[0]?.value).toBeNull();
  });

  it('explains the decision with the coach reasons once each, not with every data source', () => {
    const evidence = [
      { code: 'LAST_ACTIVITY', message: 'Morning Ride' },
      { code: 'COACH_REASON', message: 'Cel treningowy: regularność.' },
      { code: 'COACH_REASON', message: 'Cel treningowy: regularność.' },
    ].map((item) => ({ ...today.evidence[0]!, ...item }));
    const decision = (data: typeof today) => buildTodayModel({ ...base, data }).list.find((row) => row.key === 'decision');

    expect(decision({ ...today, evidence })?.items).toEqual(['Cel treningowy: regularność.']);
    expect(decision({ ...today, evidence: [], confidence: { ...today.confidence, reasons: ['Brak oceny jakości'] } })?.items).toEqual(['Brak oceny jakości']);
  });

  it('lists the day-form forecast only when a model clearly wins', () => {
    const trusted = buildTodayModel({ ...base, data: today, forecast });
    const row = trusted.list.find((item) => item.key === 'forecast');
    expect(row?.label).toBe('Prognoza na 12.11.2026');
    expect(row?.value).toBe('-1,8 bpm');
    expect(row?.to).toBe('/analysis?tab=fitness');
    expect(row?.icon).toBe('forecast');

    expect(buildTodayModel({ ...base, data: today, forecast: untrustedForecast }).list.map((item) => item.key)).not.toContain('forecast');
    expect(buildTodayModel({ ...base, data: today }).list.map((item) => item.key)).not.toContain('forecast');
    // a forecast from an old model run is not shown as today's
    expect(buildTodayModel({ ...base, data: { ...today, asOf: '2026-12-20' }, forecast }).list.map((item) => item.key)).not.toContain('forecast');
  });

  it('speaks of a break after two weeks without a ride', () => {
    const model = buildTodayModel({ ...base, data: { ...today, asOf: '2026-12-01', load: null }, readinessScore: null });

    expect(model.lead).toBe('2 tygodnie przerwy — zacznij spokojnie');
    expect(model.readiness.emptyLabel).toBe('Po przerwie');
    expect(model.list[0]?.description).toBe('Zacznij od spokojnych jazd — ocena wróci po kilku treningach.');
  });
});
