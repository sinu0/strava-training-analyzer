import { describe, expect, it } from 'vitest';

import type { WorkoutStep } from '@/types/training';

import { stubDevice } from '../testing/stubDevices';
import { TrainerSession } from '../trainerSession';

const steps: WorkoutStep[] = [
  { type: 'steady', durationSec: 60, powerPctFtpLow: 80, powerPctFtpHigh: 80 },
  { type: 'steady', durationSec: 60, powerPctFtpLow: 100, powerPctFtpHigh: 100 },
];

function controlInput(overrides: Partial<Parameters<TrainerSession['syncControl']>[0]> = {}) {
  return { running: true, steps, stepIndex: 0, stepElapsedMs: 0, adjustmentPct: 0, nowMs: 0, ...overrides };
}

describe('TrainerSession', () => {
  it('merges trainer and strap readings into live values with 3 s smoothing', () => {
    const session = new TrainerSession({ ftpWatts: 250 });
    const trainer = stubDevice('trainer', { erg: true, power: true, cadence: true });
    const strap = stubDevice('heartRate', { heartRate: true });
    session.attach(trainer);
    session.attach(strap);

    trainer.push({ powerWatts: 200, cadenceRpm: 90, speedKph: 32 }, 1_000);
    trainer.push({ powerWatts: 220 }, 2_000);
    strap.push({ heartRateBpm: 140 }, 2_000);

    expect(session.live(2_500)).toEqual({ powerWatts: 210, cadenceRpm: 90, heartRateBpm: 140, speedKph: 32 });
  });

  it('prefers the strap over heart rate reported by the trainer', () => {
    const session = new TrainerSession({ ftpWatts: 250 });
    const trainer = stubDevice('trainer');
    const strap = stubDevice('heartRate', { heartRate: true });
    session.attach(trainer);
    session.attach(strap);
    trainer.push({ heartRateBpm: 100 }, 1_000);
    strap.push({ heartRateBpm: 150 }, 1_000);
    expect(session.live(1_500).heartRateBpm).toBe(150);
  });

  it('takes power and cadence from the pedals while the trainer holds ERG, and falls back when they go silent', async () => {
    const samples: Array<{ powerWatts: number | null }> = [];
    const session = new TrainerSession({ ftpWatts: 250, onSample: (sample) => samples.push(sample) });
    const trainer = stubDevice('trainer', { erg: true, power: true });
    const pedals = stubDevice('powerMeter', { power: true });
    session.attach(trainer);
    session.attach(pedals);
    pedals.push({ powerWatts: 210, cadenceRpm: 91 }, 1_000);
    trainer.push({ powerWatts: 200, cadenceRpm: 88, speedKph: 32 }, 1_200);

    expect(session.live(1_500)).toEqual({ powerWatts: 210, cadenceRpm: 91, heartRateBpm: null, speedKph: 32 });
    expect(session.snapshot(1_500).power).toEqual({ trainer: 200, powerMeter: 210 });
    session.tick(0, 1_000, 1_500);
    expect(samples[0]?.powerWatts).toBe(210);
    await session.syncControl(controlInput({ nowMs: 1_500 }));
    expect(trainer.setTargetPower).toHaveBeenCalledWith(200);
    expect(pedals.setTargetPower).not.toHaveBeenCalled();

    trainer.push({ powerWatts: 198, cadenceRpm: 88 }, 5_000);
    expect(session.live(5_000)).toMatchObject({ powerWatts: 198, cadenceRpm: 88 });
  });

  describe('ERG corrected by the pedals', () => {
    /** Rides `seconds` against a trainer that holds what it is told by its own meter; the pedals read `pedalRatio` of it. */
    function rig(pedalRatio: number, withPedals = true) {
      const session = new TrainerSession({ ftpWatts: 250 });
      const trainer = stubDevice('trainer', { erg: true, power: true });
      const pedals = stubDevice('powerMeter', { power: true });
      session.attach(trainer);
      if (withPedals) session.attach(pedals);
      let now = 0;
      const ride = async (seconds: number, { stepIndex = 0, cadenceRpm = 90, pedalling = 1 } = {}) => {
        for (let i = 0; i < seconds; i += 1) {
          now += 1_000;
          await session.syncControl(controlInput({ stepIndex, nowMs: now }));
          const held = trainer.status().targetWatts ?? 0;
          trainer.push({ powerWatts: held }, now);
          pedals.push({ powerWatts: Math.round(held * pedalRatio * pedalling), cadenceRpm }, now);
          session.tick(stepIndex, now, now);
        }
      };
      return { session, trainer, pedals, ride, at: () => now };
    }

    it('raises the watts sent until pedals reading 5 % low average the target, and keeps that for the next step', async () => {
      const { session, trainer, ride, at } = rig(0.95);
      await ride(60);
      expect(Math.abs(session.live(at()).powerWatts! - 200)).toBeLessThanOrEqual(2);
      expect(session.snapshot(at())).toMatchObject({ target: { watts: 200 }, ergCorrectionWatts: trainer.status().targetWatts! - 200 });
      await ride(1, { stepIndex: 1 });
      expect(trainer.status().targetWatts! * 0.95).toBeGreaterThan(247);
    });

    it('lowers the watts when the pedals read high', async () => {
      const { session, ride, at } = rig(1.04);
      await ride(60);
      expect(Math.abs(session.live(at()).powerWatts! - 200)).toBeLessThanOrEqual(2);
    });

    it('sends the plain target without pedals, with one-sided pedals and to a fading rider', async () => {
      const alone = rig(0.95, false);
      await alone.ride(60);
      const oneSided = rig(0.5);
      await oneSided.ride(60);
      const fading = rig(1);
      await fading.ride(60, { cadenceRpm: 50, pedalling: 0.9 });
      for (const { trainer } of [alone, oneSided, fading]) expect(trainer.status().targetWatts).toBe(200);
    });

    it('never asks for more than 15 % over the target', async () => {
      const { trainer, ride } = rig(0.95);
      await ride(60);
      await ride(300, { pedalling: 0.92 });
      expect(trainer.status().targetWatts).toBeLessThanOrEqual(230);
    });

    it('keeps the correction while the pedals are silent and drops it when they are disconnected', async () => {
      const { session, trainer, ride, at } = rig(0.95);
      await ride(60);
      const corrected = trainer.status().targetWatts;
      await session.syncControl(controlInput({ nowMs: at() + 10_000 }));
      session.tick(0, at() + 10_000, at() + 10_000);
      await session.syncControl(controlInput({ nowMs: at() + 20_000 }));
      expect(trainer.status().targetWatts).toBe(corrected);
      session.detach('powerMeter');
      await session.syncControl(controlInput({ nowMs: at() + 30_000 }));
      expect(trainer.status().targetWatts).toBe(200);
    });
  });

  it('drops values that are older than 3 s so stale data is never shown', () => {
    const session = new TrainerSession({ ftpWatts: 250 });
    const trainer = stubDevice('trainer');
    session.attach(trainer);
    trainer.push({ powerWatts: 200, cadenceRpm: 90 }, 1_000);
    expect(session.live(5_000)).toEqual({ powerWatts: null, cadenceRpm: null, heartRateBpm: null, speedKph: null });
  });

  it('emits one sample per tick and feeds step and session metrics', () => {
    const samples: unknown[] = [];
    const session = new TrainerSession({ ftpWatts: 250, onSample: (sample) => samples.push(sample) });
    const trainer = stubDevice('trainer');
    session.attach(trainer);
    trainer.push({ powerWatts: 250, cadenceRpm: 92 }, 1_000);
    session.tick(0, 60_000, 1_500);
    expect(samples).toEqual([{ atMs: 1_500, elapsedMs: 60_000, stepIndex: 0, powerWatts: 250, cadenceRpm: 92, heartRateBpm: null, speedKph: null }]);
    expect(session.snapshot(1_500).metrics.session.avgPower).toBe(250);
  });

  it('holds ERG targets, follows steps and releases the trainer on pause', async () => {
    const session = new TrainerSession({ ftpWatts: 250 });
    const trainer = stubDevice('trainer', { erg: true });
    session.attach(trainer);

    await session.syncControl(controlInput());
    await session.syncControl(controlInput({ nowMs: 300 }));
    expect(trainer.setTargetPower).toHaveBeenCalledTimes(1);
    expect(trainer.setTargetPower).toHaveBeenLastCalledWith(200);

    await session.syncControl(controlInput({ stepIndex: 1, nowMs: 400 }));
    expect(trainer.setTargetPower).toHaveBeenLastCalledWith(250);

    await session.syncControl(controlInput({ stepIndex: 1, adjustmentPct: 5, nowMs: 2_000 }));
    expect(trainer.setTargetPower).toHaveBeenLastCalledWith(263);

    await session.syncControl(controlInput({ running: false, stepIndex: 1, nowMs: 3_000 }));
    await session.syncControl(controlInput({ running: false, stepIndex: 1, nowMs: 4_000 }));
    expect(trainer.release).toHaveBeenCalledTimes(1);

    await session.syncControl(controlInput({ stepIndex: 1, nowMs: 5_000 }));
    expect(trainer.setTargetPower).toHaveBeenLastCalledWith(250);
  });

  it('switches between ERG, resistance and free ride on request', async () => {
    const session = new TrainerSession({ ftpWatts: 250 });
    const trainer = stubDevice('trainer', { erg: true, resistance: true });
    session.attach(trainer);

    session.setMode('resistance');
    session.setResistance(35);
    await session.syncControl(controlInput());
    expect(trainer.setResistance).toHaveBeenLastCalledWith(35);
    expect(trainer.setTargetPower).not.toHaveBeenCalled();

    session.setMode('free');
    await session.syncControl(controlInput({ nowMs: 1_000 }));
    expect(trainer.release).toHaveBeenCalled();

    expect(session.snapshot(1_000).mode).toBe('free');
  });

  it('heart-rate mode holds controller power, ignores step targets and follows the pulse', async () => {
    const session = new TrainerSession({ ftpWatts: 250 });
    const trainer = stubDevice('trainer', { erg: true, power: true });
    const strap = stubDevice('heartRate', { heartRate: true });
    session.attach(trainer);
    session.attach(strap);
    session.setHrTarget(130);
    session.setMode('hr');

    await session.syncControl(controlInput({ nowMs: 0 }));
    expect(trainer.setTargetPower).toHaveBeenLastCalledWith(125);
    expect(session.snapshot(0).target).toBeNull();
    expect(session.snapshot(0).hr).toEqual({ targetBpm: 130, watts: 125, outOfReach: null });

    // the step change does not move the power in this mode
    await session.syncControl(controlInput({ stepIndex: 1, nowMs: 1_000 }));
    expect(trainer.setTargetPower).toHaveBeenCalledTimes(1);

    // pulse well below the target for 20 s → one small step up
    for (let sec = 1; sec <= 21; sec += 1) {
      strap.push({ heartRateBpm: 100 }, sec * 1000);
      trainer.push({ powerWatts: 125 }, sec * 1000);
      await session.syncControl(controlInput({ stepIndex: 1, nowMs: sec * 1000 }));
    }
    expect(trainer.setTargetPower).toHaveBeenLastCalledWith(130);

    // stopped pedalling with auto-pause off: the falling pulse must not wind the power up
    for (let sec = 22; sec <= 90; sec += 1) {
      strap.push({ heartRateBpm: 90 }, sec * 1000);
      trainer.push({ powerWatts: 0 }, sec * 1000);
      await session.syncControl(controlInput({ stepIndex: 1, nowMs: sec * 1000 }));
    }
    expect(trainer.setTargetPower).toHaveBeenLastCalledWith(130);

    await session.syncControl(controlInput({ running: false, nowMs: 91_000 }));
    expect(trainer.release).toHaveBeenCalledTimes(1);
  });

  it('route mode moves along the route with the trainer speed, sends its gradient and remembers the place', async () => {
    // 1 km flat, then 5 %
    const points = Array.from({ length: 41 }, (_, i) => ({ distance: i * 50, elevation: Math.max(0, i * 50 - 1000) * 0.05 }));
    const session = new TrainerSession({ ftpWatts: 250, restoredRoute: { routeId: 'ride:1', meters: 990 } });
    const trainer = stubDevice('trainer', { simulation: true });
    session.attach(trainer);
    session.setMode('route');
    await session.syncControl(controlInput());
    expect(trainer.release).toHaveBeenCalledTimes(1); // no route yet: free, whatever the step asks for
    expect(session.snapshot(0).target).toBeNull();

    session.setRoute({ id: 'ride:1', line: [], points });
    session.setRouteDifficulty(50);
    trainer.push({ speedKph: 36 }, 1_000);
    session.tick(0, 1_000, 1_000);
    expect(session.routeState()).toEqual({ routeId: 'ride:1', meters: 1_000 });
    await session.syncControl(controlInput({ nowMs: 1_000 }));
    expect(trainer.setSimulation).toHaveBeenLastCalledWith(1.3);

    for (let second = 2; second <= 200; second += 1) { trainer.push({ speedKph: 36 }, second * 1_000); session.tick(0, second * 1_000, second * 1_000); }
    expect(session.snapshot(200_000).route).toMatchObject({ meters: 2_000, totalMeters: 2_000, gradePct: 0 });
    await session.syncControl(controlInput({ nowMs: 200_000 }));
    expect(trainer.setSimulation).toHaveBeenLastCalledWith(0);
    await session.syncControl(controlInput({ running: false, nowMs: 201_000 }));
    expect(trainer.release).toHaveBeenCalledTimes(2);

    session.setRoute({ id: 'ride:2', line: [], points });
    expect(session.routeState()).toEqual({ routeId: 'ride:2', meters: 0 });
  });

  it('clamps the heart-rate target to a sane range', () => {
    const session = new TrainerSession({ ftpWatts: 250 });
    session.setHrTarget(300);
    expect(session.snapshot(0).hr.targetBpm).toBe(185);
  });

  it('falls back from ERG to free ride when the step has no power target', async () => {
    const session = new TrainerSession({ ftpWatts: 250 });
    const trainer = stubDevice('trainer', { erg: true });
    session.attach(trainer);
    await session.syncControl(controlInput({ steps: [{ type: 'freeRide', durationSec: 600 }] }));
    expect(trainer.setTargetPower).not.toHaveBeenCalled();
    expect(session.snapshot(0).target).toBeNull();
  });

  it('notifies subscribers when data or device status changes', () => {
    const session = new TrainerSession({ ftpWatts: 250 });
    const trainer = stubDevice('trainer');
    let calls = 0;
    session.subscribe(() => { calls += 1; });
    session.attach(trainer);
    trainer.setStatus({ state: 'RECONNECTING' });
    expect(calls).toBeGreaterThanOrEqual(2);
    expect(session.snapshot(0).devices.trainer?.state).toBe('RECONNECTING');
  });

  it('resends ERG, resistance and release after a failed write instead of assuming the trainer holds it', async () => {
    const session = new TrainerSession({ ftpWatts: 250 });
    const trainer = stubDevice('trainer', { erg: true, resistance: true });
    session.attach(trainer);

    trainer.setTargetPower.mockRejectedValueOnce(new Error('GATT write failed'));
    await session.syncControl(controlInput());
    expect(session.snapshot(0).controlError).toBe('GATT write failed');
    await session.syncControl(controlInput({ nowMs: 300 }));
    expect(trainer.setTargetPower).toHaveBeenCalledTimes(2);
    expect(session.snapshot(300).controlError).toBeNull();

    session.setMode('resistance');
    session.setResistance(35);
    trainer.setResistance.mockRejectedValueOnce(new Error('GATT write failed'));
    await session.syncControl(controlInput({ nowMs: 600 }));
    await session.syncControl(controlInput({ nowMs: 900 }));
    expect(trainer.setResistance).toHaveBeenCalledTimes(2);

    session.setMode('free');
    trainer.release.mockRejectedValueOnce(new Error('GATT write failed'));
    await session.syncControl(controlInput({ nowMs: 1_200 }));
    await session.syncControl(controlInput({ nowMs: 1_500 }));
    expect(trainer.release).toHaveBeenCalledTimes(2);
  });

  it('resends resistance after the trainer comes back from a dropped link', async () => {
    const session = new TrainerSession({ ftpWatts: 250 });
    const trainer = stubDevice('trainer', { erg: true, resistance: true });
    session.attach(trainer);
    session.setMode('resistance');
    session.setResistance(40);
    await session.syncControl(controlInput());
    await session.syncControl(controlInput({ nowMs: 300 }));
    expect(trainer.setResistance).toHaveBeenCalledTimes(1);

    // the trainer forgets what it held while the link was down
    trainer.setStatus({ state: 'RECONNECTING' });
    trainer.setStatus({ state: 'CONNECTED' });
    await session.syncControl(controlInput({ nowMs: 600 }));
    expect(trainer.setResistance).toHaveBeenCalledTimes(2);
  });
});
