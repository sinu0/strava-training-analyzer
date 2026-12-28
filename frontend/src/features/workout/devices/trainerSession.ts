import type { WorkoutStep } from '@/types/training';

import { ergTarget, shouldSendErg, type ErgCommand, type ErgTarget } from './ergController';
import { DEFAULT_HR_TARGET_BPM, clampHrTarget, hrOutOfReach, hrPowerBounds, startHrControl, stepHrControl, type HrControlState } from './hrController';
import { PEDALLING_MIN_WATTS } from '../pedalClock';
import { complianceOf, createLiveMetrics, smoothPower, type Compliance, type LiveMetrics, type LiveMetricsState, type PowerSample } from './liveMetrics';
import { devicesMessages } from './messages';
import { NO_CORRECTION, stepPedalCorrection, type PedalCorrection } from './pedalCorrection';
import { isTrainer } from './types';
import { gradeAt, routeLength, shouldSendGrade, trainerGrade, type RideRoute } from '../routeRide';

import type { DeviceKind, DeviceReading, DeviceStatus, FitnessDevice, Trainer } from './types';

/** `hr`: ERG power moved by the heart-rate controller to hold `hr.targetBpm`; the workout's power targets are ignored. `route`: the trainer follows the gradient of a route, power targets are ignored too. */
export type ControlMode = 'erg' | 'resistance' | 'free' | 'hr' | 'route';

export interface LiveValues {
  powerWatts: number | null;
  cadenceRpm: number | null;
  heartRateBpm: number | null;
  speedKph: number | null;
}

/** One recorded second of the ride. */
export interface RideSample extends LiveValues {
  /** Wall-clock time of the sample (epoch ms), needed for FIT records. */
  atMs: number;
  elapsedMs: number;
  stepIndex: number;
}

export interface ControlInput {
  running: boolean;
  steps: WorkoutStep[];
  stepIndex: number;
  stepElapsedMs: number;
  adjustmentPct: number;
  nowMs: number;
}

export interface SessionSnapshot {
  live: LiveValues;
  /** Power (3 s) of each source; `live.powerWatts` is the pedals' when they send, else the trainer's. */
  power: { trainer: number | null; powerMeter: number | null };
  metrics: ReturnType<LiveMetrics['snapshot']>;
  target: ErgTarget | null;
  /** Watts ERG asks of the trainer on top of the target so that the pedals read the target; 0 without a correction. */
  ergCorrectionWatts: number;
  compliance: Compliance;
  mode: ControlMode;
  resistancePct: number;
  /** Heart-rate mode: the pulse to hold and the power the controller asks for now (null before the first command). */
  /** `outOfReach`: the power has sat at a bound for minutes with the pulse still on the wrong side of the target. */
  hr: { targetBpm: number; watts: number | null; outOfReach: 'ceiling' | 'floor' | null };
  /** The chosen route and the place on it; null until one is loaded. */
  route: { meters: number; totalMeters: number; gradePct: number; trainerGradePct: number } | null;
  devices: Partial<Record<DeviceKind, DeviceStatus>>;
  controlError: string | null;
}

/** How far along a route the rider is, saved with the ride trace. */
export interface RoutePosition {
  routeId: string;
  meters: number;
}

interface Latest {
  value: number;
  at: number;
}

const STALE_MS = 3_000;
const POWER_HISTORY_MS = 5_000;

/**
 * Framework-free core of the trainer mode: merges device readings, keeps
 * per-second metrics and drives ERG / resistance on the trainer.
 */
export class TrainerSession {
  private readonly devices = new Map<DeviceKind, { device: FitnessDevice; unsubscribe: () => void }>();
  private readonly listeners = new Set<() => void>();
  private readonly powerHistory: Record<'trainer' | 'powerMeter', PowerSample[]> = { trainer: [], powerMeter: [] };
  private readonly latest: Partial<Record<'pedalCadence' | 'cadence' | 'speed' | 'strapHeartRate' | 'trainerHeartRate', Latest>> = {};
  private readonly metrics: LiveMetrics;
  private mode: ControlMode = 'erg';
  private resistancePct = 30;
  private lastErg: (ErgCommand & { at: number }) | null = null;
  private lastResistance: number | null = null;
  private released = false;
  private route: RideRoute | null = null;
  private routePosition: RoutePosition | null;
  private routeDifficultyPct = 100;
  private lastGrade: { gradePct: number; at: number } | null = null;
  private target: ErgTarget | null = null;
  private pedalCorrection: PedalCorrection = NO_CORRECTION;
  private hrTargetBpm = DEFAULT_HR_TARGET_BPM;
  private hrControl: HrControlState | null = null;
  private controlError: string | null = null;

  constructor(private readonly options: { ftpWatts: number | null; onSample?: (sample: RideSample) => void; restoredMetrics?: LiveMetricsState | null; restoredRoute?: RoutePosition | null }) {
    this.routePosition = options.restoredRoute ?? null;
    this.metrics = createLiveMetrics(options.ftpWatts, options.restoredMetrics);
  }

  /** Session totals to persist with the ride trace. */
  metricsState(): LiveMetricsState {
    return this.metrics.state();
  }

  attach(device: FitnessDevice) {
    this.detach(device.kind);
    const offReading = device.onReading((reading, at) => this.ingest(device.kind, reading, at));
    let wasConnected = device.status().state === 'CONNECTED';
    const offStatus = device.onStatus((status) => {
      const connected = status.state === 'CONNECTED';
      // back after a drop: the trainer lost what it held, so the next sync resends ERG / resistance
      if (device.kind === 'trainer' && connected && !wasConnected) this.resetControl();
      wasConnected = connected;
      this.emit();
    });
    this.devices.set(device.kind, { device, unsubscribe: () => { offReading(); offStatus(); } });
    if (device.kind === 'trainer') this.resetControl();
    this.emit();
  }

  detach(kind: DeviceKind) {
    this.devices.get(kind)?.unsubscribe();
    this.devices.delete(kind);
    // the correction belongs to this pair of trainer and pedals
    if (kind !== 'heartRate') this.pedalCorrection = NO_CORRECTION;
    this.emit();
  }

  device(kind: DeviceKind): FitnessDevice | null {
    return this.devices.get(kind)?.device ?? null;
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  setMode(mode: ControlMode) {
    if (mode === 'hr' && this.mode !== 'hr') this.hrControl = null; // restart from the power ridden now
    this.mode = mode;
    this.resetControl();
    this.emit();
  }

  setResistance(percent: number) {
    this.resistancePct = Math.max(0, Math.min(100, Math.round(percent)));
    this.emit();
  }

  setHrTarget(bpm: number) {
    this.hrTargetBpm = clampHrTarget(bpm);
    this.emit();
  }

  /** Another route starts from its beginning; the same one (loaded again after a reload) goes on where it was. */
  setRoute(route: RideRoute | null) {
    if (route && this.routePosition?.routeId !== route.id) this.routePosition = { routeId: route.id, meters: 0 };
    this.route = route;
    this.emit();
  }

  /** Share of the real gradient the trainer reproduces (%). */
  setRouteDifficulty(percent: number) {
    this.routeDifficultyPct = percent;
    this.emit();
  }

  restartRoute() {
    if (this.routePosition) this.routePosition = { ...this.routePosition, meters: 0 };
    this.emit();
  }

  routeState(): RoutePosition | null {
    return this.routePosition;
  }

  live(nowMs: number): LiveValues {
    const fresh = (entry: Latest | undefined) => (entry && nowMs - entry.at <= STALE_MS ? entry.value : null);
    return {
      powerWatts: smoothPower(this.powerHistory.powerMeter, nowMs) ?? smoothPower(this.powerHistory.trainer, nowMs),
      cadenceRpm: fresh(this.latest.pedalCadence) ?? fresh(this.latest.cadence),
      heartRateBpm: fresh(this.latest.strapHeartRate) ?? fresh(this.latest.trainerHeartRate),
      speedKph: fresh(this.latest.speed),
    };
  }

  /** Called once per second while the workout runs: records a sample and updates metrics. */
  tick(stepIndex: number, elapsedMs: number, nowMs: number) {
    const values = this.live(nowMs);
    this.metrics.tick(values, stepIndex);
    if (this.mode === 'erg' && this.target && this.lastErg) {
      this.pedalCorrection = stepPedalCorrection(this.pedalCorrection, {
        nowMs, pedalWatts: smoothPower(this.powerHistory.powerMeter, nowMs), cadenceRpm: values.cadenceRpm, targetWatts: this.target.watts,
      });
    }
    if (this.mode === 'route' && this.route && this.routePosition) {
      const meters = Math.min(routeLength(this.route.points), this.routePosition.meters + (values.speedKph ?? 0) / 3.6);
      this.routePosition = { ...this.routePosition, meters };
    }
    this.options.onSample?.({ atMs: nowMs, elapsedMs, stepIndex, ...values });
    this.emit();
  }

  snapshot(nowMs: number): SessionSnapshot {
    const live = this.live(nowMs);
    const devices: SessionSnapshot['devices'] = {};
    this.devices.forEach(({ device }, kind) => { devices[kind] = device.status(); });
    return {
      live,
      power: { trainer: smoothPower(this.powerHistory.trainer, nowMs), powerMeter: smoothPower(this.powerHistory.powerMeter, nowMs) },
      metrics: this.metrics.snapshot(),
      target: this.target,
      ergCorrectionWatts: this.mode === 'erg' && this.target ? this.correctedWatts(this.target) - this.target.watts : 0,
      compliance: complianceOf(live.powerWatts, this.target),
      mode: this.mode,
      resistancePct: this.resistancePct,
      hr: {
        targetBpm: this.hrTargetBpm,
        watts: this.mode === 'hr' ? this.hrControl?.watts ?? null : null,
        outOfReach: this.mode === 'hr' ? hrOutOfReach(this.hrControl, nowMs) : null,
      },
      route: this.routeSnapshot(),
      devices,
      controlError: this.controlError,
    };
  }

  /** Applies the current workout position to the trainer (idempotent, throttled). */
  async syncControl(input: ControlInput): Promise<void> {
    const step = input.steps[input.stepIndex];
    this.target = this.mode === 'hr' || this.mode === 'route' ? null : ergTarget(step, input.stepElapsedMs, this.options.ftpWatts, input.adjustmentPct);
    const trainer = this.trainer();
    if (!trainer) return;

    try {
      if (!input.running || this.mode === 'free' || (this.mode === 'erg' && !this.target) || (this.mode === 'route' && !this.route)) {
        if (!this.released) {
          this.released = true;
          this.lastErg = null;
          this.lastResistance = null;
          this.lastGrade = null;
          this.pedalCorrection = { ...this.pedalCorrection, window: null };
          await trainer.release();
        }
        return;
      }
      if (this.mode === 'erg' && this.target) {
        if (!trainer.status().capabilities.erg) return;
        const next = { watts: this.correctedWatts(this.target), stepIndex: input.stepIndex };
        if (!this.released && !shouldSendErg(this.lastErg, next, input.nowMs)) return;
        this.released = false;
        this.lastErg = { ...next, at: input.nowMs };
        await trainer.setTargetPower(next.watts);
      } else if (this.mode === 'resistance') {
        if (!trainer.status().capabilities.resistance) return;
        if (!this.released && this.lastResistance === this.resistancePct) return;
        this.released = false;
        this.lastResistance = this.resistancePct;
        this.lastErg = null;
        await trainer.setResistance(this.resistancePct);
      } else if (this.mode === 'hr') {
        if (!trainer.status().capabilities.erg) return;
        const { ftpWatts } = this.options;
        const live = this.live(input.nowMs);
        // not pedalling (auto-pause off): the pulse falls for a reason the controller must not answer with more watts,
        // so it holds as if the pulse were missing and the rider restarts against the same load
        const pedalling = live.powerWatts != null && live.powerWatts >= PEDALLING_MIN_WATTS;
        this.hrControl = stepHrControl(this.hrControl ?? startHrControl(ftpWatts, input.nowMs, live.powerWatts), {
          nowMs: input.nowMs, bpm: pedalling ? live.heartRateBpm : null, targetBpm: this.hrTargetBpm, bounds: hrPowerBounds(ftpWatts),
        });
        // stepIndex is fixed: only the controller moves the power, never a step change
        const next = { watts: this.hrControl.watts, stepIndex: -1 };
        if (!this.released && !shouldSendErg(this.lastErg, next, input.nowMs)) return;
        this.released = false;
        this.lastErg = { ...next, at: input.nowMs };
        this.lastResistance = null;
        await trainer.setTargetPower(next.watts);
      } else if (this.mode === 'route') {
        if (!trainer.status().capabilities.simulation) return;
        const gradePct = this.routeSnapshot()!.trainerGradePct;
        if (!this.released && !shouldSendGrade(this.lastGrade, gradePct, input.nowMs)) return;
        this.released = false;
        this.lastGrade = { gradePct, at: input.nowMs };
        await trainer.setSimulation(gradePct);
      }
      this.setControlError(null);
    } catch (error) {
      // the write did not land: forget what we think the trainer holds so the next tick resends
      this.resetControl();
      this.setControlError(error instanceof Error ? error.message : devicesMessages.t('controlCommandFailed'));
    }
  }

  dispose() {
    this.devices.forEach(({ unsubscribe }) => unsubscribe());
    this.devices.clear();
    this.listeners.clear();
  }

  private trainer(): Trainer | null {
    const device = this.device('trainer');
    return isTrainer(device) && device.status().state === 'CONNECTED' ? device : null;
  }

  /** Forget what the trainer holds (new device or mode): the next sync sends a fresh command. */
  private resetControl() {
    this.lastErg = null;
    this.lastResistance = null;
    this.lastGrade = null;
    this.released = false;
    this.pedalCorrection = { ...this.pedalCorrection, window: null };
  }

  private correctedWatts(target: ErgTarget): number {
    return Math.round(target.watts * this.pedalCorrection.factor);
  }

  private routeSnapshot(): SessionSnapshot['route'] {
    if (!this.route || !this.routePosition) return null;
    const { meters } = this.routePosition;
    const gradePct = gradeAt(this.route.points, meters);
    return { meters, totalMeters: routeLength(this.route.points), gradePct, trainerGradePct: trainerGrade(gradePct, this.routeDifficultyPct) };
  }

  private setControlError(message: string | null) {
    if (this.controlError === message) return;
    this.controlError = message;
    this.emit();
  }

  private ingest(kind: DeviceKind, reading: DeviceReading, at: number) {
    if (reading.powerWatts != null) {
      const source = kind === 'powerMeter' ? 'powerMeter' : 'trainer';
      this.powerHistory[source] = [...this.powerHistory[source], { at, watts: reading.powerWatts }].filter((sample) => sample.at > at - POWER_HISTORY_MS);
    }
    if (reading.cadenceRpm != null) this.latest[kind === 'powerMeter' ? 'pedalCadence' : 'cadence'] = { value: reading.cadenceRpm, at };
    if (reading.speedKph != null) this.latest.speed = { value: reading.speedKph, at };
    if (reading.heartRateBpm != null) {
      this.latest[kind === 'heartRate' ? 'strapHeartRate' : 'trainerHeartRate'] = { value: reading.heartRateBpm, at };
    }
    this.emit();
  }

  private emit() {
    this.listeners.forEach((listener) => listener());
  }
}
