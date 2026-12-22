import type { WorkoutExecution, WorkoutStep } from '@/types/training';

import type { ActualPowerPoint } from './chart/WorkoutPowerChart';

/** The test is a plan entry without a template (no seed migration), recognised by its name in either language. */
export const RAMP_TEST_NAMES = { pl: 'Test rampowy', en: 'Ramp test' } as const;

const START_PCT = 46;
const STEP_PCT = 6;
const STEP_SEC = 60;
/** 46 → 190 % FTP: nobody finishes it, the test ends when the rider can no longer hold the step. */
const STEPS = 25;
const WINDOW_SEC = 60;
/** A minute with fewer samples has a pause or a dropped link in it. */
const MIN_WINDOW_SAMPLES = 55;
/** Stopped earlier than this the ramp never got hard (46 → 70 % FTP), so the best minute says nothing about FTP. */
const MIN_TEST_SAMPLES = 300;
const FTP_SHARE = 0.75;
/** Ramp of a rider without an FTP: 92 W and 12 W more each minute, up to 380 W. */
const FTP_WITHOUT_PROFILE = 200;

export const isRampTest = (name: string | null | undefined) => name === RAMP_TEST_NAMES.pl || name === RAMP_TEST_NAMES.en;

export function rampTestSteps(): WorkoutStep[] {
  return Array.from({ length: STEPS }, (_, index) => {
    const pct = START_PCT + index * STEP_PCT;
    // steady, not interval: an interval is an on/off pair with repeats, which exporters and the player expand
    return { type: 'steady', name: `${pct}%`, durationType: 'TIME', durationSec: STEP_SEC, powerPctFtpLow: pct, powerPctFtpHigh: pct };
  });
}

/** Without an FTP the %FTP steps have no watts for the trainer to hold; the result is measured in watts, so any ramp will do. */
export function withRampFtp(execution: WorkoutExecution | null): WorkoutExecution | null {
  if (!execution || execution.ftpWatts || !isRampTest(execution.workoutNameSnapshot)) return execution;
  return { ...execution, ftpWatts: FTP_WITHOUT_PROFILE };
}

export interface RampTestResult {
  bestMinuteWatts: number;
  /** A suggestion only: the rider decides whether it becomes the profile FTP. */
  ftpWatts: number;
}

/**
 * FTP from the ride's power trace (1 Hz points in % of the FTP the test ran with): best continuous 60 s mean × 0.75.
 * The player keeps the trace across a reload (`traceStore`, saved every 15 s), so at most the last 15 s are lost.
 */
export function rampTestResult(points: ActualPowerPoint[], ftpWatts: number | null): RampTestResult | null {
  if (!ftpWatts || points.length < MIN_TEST_SAMPLES) return null;
  const secs = points.map((point) => point.sec);
  const watts = points.map((point) => (point.pct * ftpWatts) / 100);
  let best = 0;
  let start = 0;
  let sum = 0;
  for (let end = 0; end < watts.length; end += 1) {
    const endSec = secs[end] ?? 0;
    sum += watts[end] ?? 0;
    while (endSec - (secs[start] ?? endSec) >= WINDOW_SEC) sum -= watts[start++] ?? 0;
    const count = end - start + 1;
    if (count >= MIN_WINDOW_SAMPLES) best = Math.max(best, sum / count);
  }
  if (best === 0) return null;
  const bestMinuteWatts = Math.round(best);
  return { bestMinuteWatts, ftpWatts: Math.round(bestMinuteWatts * FTP_SHARE) };
}
