import { describe, expect, it } from 'vitest';

import {
  actualPower, belowTargetSnapshot, noDevicesSnapshot, pausedExecution, sessionSnapshot, workoutExecution,
} from '@/storybook/fixtures/workout';

import { buildCockpitModel, profileSegments, type CockpitModelInput } from '../cockpitModel';
import { cockpitMessages } from '../messages';

const base: CockpitModelInput = {
  execution: workoutExecution, snapshot: sessionSnapshot, cue: null, online: true, saving: false, wakeMode: 'ACTIVE',
  recording: true, recordingDegraded: false, actualPower, locale: 'pl-PL', t: cockpitMessages.t,
};

describe('buildCockpitModel', () => {
  it('flashes the step block during the 3-2-1 countdown', () => {
    const ending = { ...workoutExecution, stepElapsedMs: 598_000 };
    expect(buildCockpitModel({ ...base, execution: ending }).step.flash).toBe(true);
    expect(buildCockpitModel({ ...base, execution: { ...ending, status: 'PAUSED' } }).step.flash).toBe(false);
  });

  it('maps a ride in ERG on target: live figures, session totals, current step, plan, control and profile', () => {
    const model = buildCockpitModel(base);

    expect(model.title).toBe('Próg 2 × 10 min');
    // all is well: no status chips, devices named with battery, recording on
    expect(model.status).toEqual([]);
    expect(model.devices.map((d) => [d.kind, d.label, d.tone])).toEqual([['trainer', 'Wahoo KICKR CORE', 'success'], ['heartRate', 'HRM-Pro · 82%', 'success']]);
    expect(model.recording).toBe(true);
    expect(model.noDevices).toBe(false);

    expect(model.live.cadence).toEqual({ value: '91', hint: 'śr. 91' });
    expect(model.live.power).toEqual({ value: '271', tone: 'primary', target: { label: 'cel 273 W · w celu', tone: 'success' } });
    expect(model.live.heartRate).toEqual({ value: '156', hint: 'śr. 151 · maks 162', tone: 'error' });

    expect(model.stats.map((s) => [s.key, s.value, s.unit])).toEqual([
      ['time', '14:12', '/ 45:00'], ['distance', '7,4', 'km'], ['work', '182', 'kJ'], ['tss', '16', undefined],
    ]);

    expect(model.step).toEqual({
      count: 'KROK 2 z 6', zone: 'Z4 · 95–100%', title: 'Próg 1', duration: '10 min', watts: '266–280',
      countdown: '5:48', countdownLabel: 'do końca kroku', progress: 0.42, scale: ['4:12', '10:00'],
      next: 'Następny: Przerwa · 5 min @ 140–154 W', summary: 'krok śr. 268 · maks 289 · NP 231',
      note: 'Równo, bez szarpania. Oddech pod kontrolą.', flash: false,
    });

    expect(model.plan.remaining).toBe('zostało 30:48');
    expect(model.plan.steps.map((s) => [s.name, s.duration, s.target, s.zone, s.state])).toEqual([
      ['Rozgrzewka', '10 min', '140–196 W', 'Z2', 'done'],
      ['Próg 1', '10 min', '266–280 W', 'Z4', 'current'],
      ['Przerwa', '5 min', '140–154 W', 'Z1', 'upcoming'],
      ['Próg 2', '10 min', '266–280 W', 'Z4', 'upcoming'],
      ['Schłodzenie', '10 min', '168–126 W', 'Z1', 'upcoming'],
      ['Swobodnie', 'LAP', 'Dowolna', null, 'upcoming'],
    ]);

    expect(model.control).toEqual({
      mode: 'erg', canErg: true, canResistance: true, canHr: true, canRoute: true, hrTargetLabel: 'Cel tętna: 130 bpm',
      ergBadge: 'ERG 273 W', resistancePct: 30, resistanceLabel: 'Opór: 30%',
      hint: 'Trenażer trzyma cel 273 W niezależnie od przełożenia i kadencji.',
    });

    // 852 s ridden of the 2700 s with a duration (the LAP step has none)
    expect(model.profile.progress).toBeCloseTo(852 / 2700);
    expect(model.profile.trace).toHaveLength(actualPower.length);
    expect(model.profile.trace[1]).toEqual({ sec: 6, level: actualPower[1]!.pct });
    expect(model.dock).toEqual({ paused: false, lapStep: false, intensity: '+0%' });
  });

  it('says when the trainer is sent other watts than the target because of the pedals', () => {
    const model = buildCockpitModel({ ...base, snapshot: { ...sessionSnapshot, ergCorrectionWatts: 10 } });
    expect(model.control.hint).toContain('trenażer dostaje 283 W');
  });

  it('heart-rate mode: the target of the moment is the pulse, ± shows the bpm target, ERG badge shows the controller power', () => {
    const snapshot = {
      ...sessionSnapshot, target: null, compliance: 'unknown' as const, mode: 'hr' as const, hr: { targetBpm: 132, watts: 150, outOfReach: null as 'ceiling' | 'floor' | null },
      live: { ...sessionSnapshot.live, powerWatts: 152, heartRateBpm: 140 },
      devices: { ...sessionSnapshot.devices, trainer: { ...sessionSnapshot.devices.trainer!, targetWatts: 150 } },
    };
    const model = buildCockpitModel({ ...base, snapshot });
    expect(model.live.power.target).toEqual({ label: 'cel 132 bpm · powyżej celu', tone: 'error' });
    expect(model.live.heartRate).toEqual({ value: '140', hint: 'Cel tętna: 132 bpm', tone: 'error' });
    expect(model.control.ergBadge).toBe('ERG 150 W');
    expect(model.control.hint).toContain('112–238 W');
    expect(model.dock.intensity).toBe('132 bpm');

    const noPulse = buildCockpitModel({ ...base, snapshot: { ...snapshot, live: { ...snapshot.live, heartRateBpm: null } } });
    expect(noPulse.control.hint).toBe('Brak tętna — moc trzymana bez zmian. Połącz pasek HR.');
    expect(noPulse.live.power.target?.tone).toBe('neutral');

    const ceiling = buildCockpitModel({ ...base, snapshot: { ...snapshot, hr: { ...snapshot.hr, watts: 238, outOfReach: 'ceiling' } } });
    expect(ceiling.control.hint).toContain('238 W');
    expect(ceiling.control.hint).toContain('obniż cel');
  });

  it('route mode: the gradient takes the target\'s place and ± shows the difficulty', () => {
    const route = { meters: 12_340, totalMeters: 34_400, gradePct: 6.04, trainerGradePct: 3 };
    const ride = { ...base, routeDifficultyPct: 50, snapshot: { ...sessionSnapshot, mode: 'route' as const, target: null, compliance: 'unknown' as const, route } };
    const model = buildCockpitModel(ride);
    expect(model.live.power.target).toEqual({ label: 'nachylenie 6,0%', tone: 'primary' });
    expect(model.control.hint).toContain('12,3 z 34,4 km · trenażer 3,0% (trudność 50%');
    expect(model.dock.intensity).toBe('50%');
    expect(buildCockpitModel({ ...ride, snapshot: { ...ride.snapshot, route: { ...route, meters: 34_400 } } }).control.hint).toContain('Koniec trasy');
    expect(buildCockpitModel({ ...ride, snapshot: { ...ride.snapshot, route: null } }).control.hint).toContain('Wybierz trasę');
  });

  it('warns calmly when paused, offline, saving, recording only in memory and without a wake lock', () => {
    const model = buildCockpitModel({
      ...base, execution: pausedExecution, online: false, saving: true, recordingDegraded: true, wakeMode: 'FALLBACK',
    });

    expect(model.status.map((s) => [s.key, s.label, s.tone])).toEqual([
      ['offline', 'Offline — zmiany w kolejce', 'warning'],
      ['memory', 'Nagranie tylko w pamięci — nie odświeżaj strony', 'warning'],
      ['saving', 'Zapisywanie…', 'neutral'],
      ['wake', 'Wake Lock niedostępny', 'neutral'],
    ]);
    expect(model.status[3]?.hint).toMatch(/dłuższą blokadę ekranu/);
    expect(model.dock).toEqual({ paused: true, lapStep: false, intensity: '-5%' });
    // the intensity adjustment moves every target
    expect(model.step.watts).toBe('253–266');
  });

  it('before pairing: dashes for the numbers, device states, no ERG and a connect prompt', () => {
    const model = buildCockpitModel({ ...base, snapshot: noDevicesSnapshot, actualPower: [], recording: false, wakeMode: 'OFF' });

    expect(model.noDevices).toBe(true);
    expect(model.devices.map((d) => [d.label, d.tone])).toEqual([['Trenażer: nie połączono', 'neutral'], ['Pasek HR: nie połączono', 'neutral']]);
    expect(model.live.cadence).toEqual({ value: '—', hint: 'śr. —' });
    expect(model.live.power).toEqual({ value: '—', tone: undefined, target: { label: 'cel 273 W · brak celu', tone: 'neutral' } });
    expect(model.live.heartRate.tone).toBeUndefined();
    expect(model.stats.find((s) => s.key === 'tss')?.value).toBe('—');
    expect(model.control).toMatchObject({ mode: 'free', canErg: false, canResistance: false, ergBadge: null, hint: 'Połącz trenażer, aby sterować oporem.' });
    expect(model.status.map((s) => s.label)).toEqual(['Wake Lock wyłączony']);
  });

  it('below target in resistance mode: the power reads in the warning tone and the cue passes through', () => {
    const cue = { key: 'power-up', tone: 'warning' as const, text: 'Zwiększ moc do 266 W' };
    const model = buildCockpitModel({ ...base, snapshot: belowTargetSnapshot, cue });

    expect(model.live.power.tone).toBe('warning');
    expect(model.live.power.target).toEqual({ label: 'cel 273 W · poniżej celu', tone: 'warning' });
    expect(model.cue).toBe(cue);
    expect(model.control).toMatchObject({ mode: 'resistance', ergBadge: null, hint: 'Stały opór — moc zależy od Twojej kadencji i przełożenia.' });
  });

  it('a lap step counts up and has no end on its scale', () => {
    const model = buildCockpitModel({ ...base, execution: { ...workoutExecution, currentStepIndex: 5, stepElapsedMs: 65_000 } });

    expect(model.step).toMatchObject({
      count: 'KROK 6 z 6', zone: 'Dowolna', duration: 'LAP', watts: '—', countdown: '1:05', countdownLabel: 'czas kroku',
      progress: 0, scale: ['1:05', 'LAP'], next: 'Następny: Koniec treningu', note: null,
    });
    expect(model.dock.lapStep).toBe(true);
  });
});

describe('profileSegments', () => {
  it('turns ramps into stairs in the direction the trainer rides them and drops lap steps', () => {
    const segments = profileSegments([
      { type: 'warmup', durationSec: 300, powerPctFtpLow: 50, powerPctFtpHigh: 70 },
      { type: 'steady', durationSec: 600, powerPctFtpLow: 95, powerPctFtpHigh: 100 },
      { type: 'cooldown', durationSec: 120, powerPctFtpLow: 40, powerPctFtpHigh: 60 },
      { type: 'freeRide', durationType: 'LAP_BUTTON' },
    ]);

    // warm-up: one stair a minute, rising
    expect(segments.slice(0, 5).map((s) => [s.durationSec, s.level])).toEqual([[60, 52], [60, 56], [60, 60], [60, 64], [60, 68]]);
    expect(segments[5]).toEqual({ durationSec: 600, level: 97.5, zone: 'Z4' });
    // cool-down: at least two stairs, falling
    expect(segments.slice(6).map((s) => s.level)).toEqual([55, 45]);
    expect(segments.reduce((sum, s) => sum + s.durationSec, 0)).toBe(1020);
  });

  it('keeps interval repeats as work and rest bars', () => {
    const segments = profileSegments([{ type: 'interval', repeat: 2, onDurationSec: 30, offDurationSec: 30, onPowerPctFtpLow: 120, onPowerPctFtpHigh: 120, offPowerPctFtpLow: 50, offPowerPctFtpHigh: 50 }]);
    expect(segments.map((s) => [s.level, s.zone])).toEqual([[120, 'Z5'], [50, 'Z1'], [120, 'Z5'], [50, 'Z1']]);
  });
});
