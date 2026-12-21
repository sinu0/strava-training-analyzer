import type { ErgTarget } from './ergController';

export interface PowerSample {
  at: number;
  watts: number;
}

export interface TickValues {
  powerWatts: number | null;
  heartRateBpm: number | null;
  cadenceRpm: number | null;
  speedKph?: number | null;
}

export interface MetricsWindow {
  durationSec: number;
  avgPower: number | null;
  maxPower: number | null;
  avgHeartRate: number | null;
  maxHeartRate: number | null;
  avgCadence: number | null;
}

export interface SessionMetrics extends MetricsWindow {
  kilojoules: number;
  /** Virtual distance integrated from the trainer's speed. */
  distanceKm: number;
  normalizedPower: number | null;
  intensityFactor: number | null;
  tss: number | null;
}

export type Compliance = 'in' | 'below' | 'above' | 'unknown';

const SMOOTHING_MS = 3_000;
const NP_WINDOW_SEC = 30;
const RANGE_TOLERANCE = 0.03;
const SINGLE_TARGET_TOLERANCE = 0.05;

/** Mean power over the last 3 s — the value athletes read while riding. */
export function smoothPower(samples: PowerSample[], nowMs: number): number | null {
  const recent = samples.filter((sample) => sample.at > nowMs - SMOOTHING_MS && sample.at <= nowMs);
  if (!recent.length) return null;
  return Math.round(recent.reduce((sum, sample) => sum + sample.watts, 0) / recent.length);
}

export function complianceOf(powerWatts: number | null, target: ErgTarget | null): Compliance {
  if (powerWatts == null || !target) return 'unknown';
  const single = target.lowWatts === target.highWatts;
  const tolerance = single ? SINGLE_TARGET_TOLERANCE : RANGE_TOLERANCE;
  if (powerWatts < target.lowWatts * (1 - tolerance)) return 'below';
  if (powerWatts > target.highWatts * (1 + tolerance)) return 'above';
  return 'in';
}

type AccumulatorState = Pick<Accumulator, 'durationSec' | 'power' | 'heart' | 'cadence'>;

class Accumulator {
  durationSec = 0;
  power = { sum: 0, count: 0, max: 0 };
  heart = { sum: 0, count: 0, max: 0 };
  cadence = { sum: 0, count: 0 };

  static from(state: AccumulatorState) {
    return Object.assign(new Accumulator(), structuredClone(state));
  }

  add(values: TickValues) {
    this.durationSec += 1;
    if (values.powerWatts != null) {
      this.power.sum += values.powerWatts;
      this.power.count += 1;
      this.power.max = Math.max(this.power.max, values.powerWatts);
    }
    if (values.heartRateBpm != null) {
      this.heart.sum += values.heartRateBpm;
      this.heart.count += 1;
      this.heart.max = Math.max(this.heart.max, values.heartRateBpm);
    }
    if (values.cadenceRpm != null) {
      this.cadence.sum += values.cadenceRpm;
      this.cadence.count += 1;
    }
  }

  window(): MetricsWindow {
    const mean = (bucket: { sum: number; count: number }) => (bucket.count ? Math.round(bucket.sum / bucket.count) : null);
    return {
      durationSec: this.durationSec,
      avgPower: mean(this.power),
      maxPower: this.power.count ? this.power.max : null,
      avgHeartRate: mean(this.heart),
      maxHeartRate: this.heart.count ? this.heart.max : null,
      avgCadence: mean(this.cadence),
    };
  }
}

/** Session totals as plain JSON, so a reloaded player carries on with the same NP, TSS and kJ. */
export interface LiveMetricsState {
  session: AccumulatorState;
  joules: number;
  distanceKm: number;
  rolling: number[];
  fourthPowerSum: number;
  fourthPowerCount: number;
}

/**
 * Session and step statistics fed once per second (the recording rate).
 * NP uses the standard 30 s rolling average raised to the 4th power.
 */
export function createLiveMetrics(ftpWatts: number | null, restored?: LiveMetricsState | null) {
  const session = restored ? Accumulator.from(restored.session) : new Accumulator();
  // the current step's own window starts over after a reload
  let step = new Accumulator();
  let stepIndex: number | null = null;
  let joules = restored?.joules ?? 0;
  let distanceKm = restored?.distanceKm ?? 0;
  const rolling: number[] = [...(restored?.rolling ?? [])];
  let rollingSum = rolling.reduce((sum, watts) => sum + watts, 0);
  let fourthPowerSum = restored?.fourthPowerSum ?? 0;
  let fourthPowerCount = restored?.fourthPowerCount ?? 0;

  return {
    state(): LiveMetricsState {
      return { session: structuredClone({ durationSec: session.durationSec, power: session.power, heart: session.heart, cadence: session.cadence }), joules, distanceKm, rolling: [...rolling], fourthPowerSum, fourthPowerCount };
    },
    tick(values: TickValues, currentStepIndex: number) {
      if (stepIndex !== currentStepIndex) {
        step = new Accumulator();
        stepIndex = currentStepIndex;
      }
      session.add(values);
      step.add(values);
      const watts = values.powerWatts ?? 0;
      joules += watts;
      distanceKm += (values.speedKph ?? 0) / 3600;
      rolling.push(watts);
      rollingSum += watts;
      if (rolling.length > NP_WINDOW_SEC) rollingSum -= rolling.shift() ?? 0;
      if (rolling.length === NP_WINDOW_SEC) {
        fourthPowerSum += (rollingSum / NP_WINDOW_SEC) ** 4;
        fourthPowerCount += 1;
      }
    },
    snapshot(): { session: SessionMetrics; step: MetricsWindow } {
      const base = session.window();
      const normalizedPower = fourthPowerCount && base.avgPower != null ? Math.round((fourthPowerSum / fourthPowerCount) ** 0.25) : null;
      const intensityFactor = normalizedPower != null && ftpWatts ? normalizedPower / ftpWatts : null;
      const tss = intensityFactor != null && ftpWatts && normalizedPower != null
        ? (base.durationSec * normalizedPower * intensityFactor) / (ftpWatts * 3600) * 100
        : null;
      return {
        session: { ...base, kilojoules: joules / 1000, distanceKm, normalizedPower, intensityFactor, tss },
        step: step.window(),
      };
    },
  };
}

export type LiveMetrics = ReturnType<typeof createLiveMetrics>;
