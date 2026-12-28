/**
 * ERG by the pedals: the trainer holds the target by its own meter, which can read a constant few percent more than
 * the pedals. This scales the watts sent to the trainer until the pedals average the target.
 */

export interface PedalCorrection {
  /** Watts sent to the trainer = target × factor. */
  factor: number;
  /** Current averaging window; null before the first reading and after a correction. */
  window: { startedAt: number; lastTarget: number; pedalSum: number; targetSum: number; count: number } | null;
}

export const NO_CORRECTION: PedalCorrection = { factor: 1, window: null };

/** Trainer and 3 s smoothing need this long to settle after a new target. */
const SETTLE_MS = 8_000;
const WINDOW_SAMPLES = 12;
/** A ramp moves less than this per second; more is a new target. */
const TARGET_JUMP_WATTS = 5;
const MIN_ERROR_WATTS = 2;
const MAX_STEP = 0.05;
/** Meters differ by a few percent; more means one-sided pedals or a rider who cannot hold the power. */
const MAX_CORRECTION = 0.15;
/** Below this cadence the rider is fading: more watts would only stall the pedals. */
const MIN_CADENCE_RPM = 60;

/** One second of ERG riding. `pedalWatts` is null while the pedals are silent: the factor found so far stays. */
export function stepPedalCorrection(
  state: PedalCorrection,
  input: { nowMs: number; pedalWatts: number | null; cadenceRpm: number | null; targetWatts: number },
): PedalCorrection {
  const { nowMs, pedalWatts, cadenceRpm, targetWatts } = input;
  const usable = pedalWatts != null && targetWatts > 0
    && Math.abs(pedalWatts - targetWatts) <= targetWatts * 2 * MAX_CORRECTION
    && (cadenceRpm == null || cadenceRpm >= MIN_CADENCE_RPM);
  if (!usable) return { ...state, window: null };

  const { window } = state;
  if (!window || Math.abs(targetWatts - window.lastTarget) >= TARGET_JUMP_WATTS) {
    return { ...state, window: { startedAt: nowMs, lastTarget: targetWatts, pedalSum: 0, targetSum: 0, count: 0 } };
  }
  if (nowMs - window.startedAt < SETTLE_MS) return { ...state, window: { ...window, lastTarget: targetWatts } };

  const next = {
    ...window, lastTarget: targetWatts,
    pedalSum: window.pedalSum + pedalWatts, targetSum: window.targetSum + targetWatts, count: window.count + 1,
  };
  if (next.count < WINDOW_SAMPLES) return { ...state, window: next };

  const error = (next.targetSum - next.pedalSum) / next.count;
  const ratio = next.targetSum / next.pedalSum;
  if (Math.abs(error) < MIN_ERROR_WATTS || Math.abs(ratio - 1) > MAX_CORRECTION) return { ...state, window: null };
  const step = Math.max(1 - MAX_STEP, Math.min(1 + MAX_STEP, ratio));
  return { factor: Math.max(1 - MAX_CORRECTION, Math.min(1 + MAX_CORRECTION, state.factor * step)), window: null };
}
