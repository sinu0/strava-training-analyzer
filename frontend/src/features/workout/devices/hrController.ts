/**
 * Heart-rate target mode: the trainer holds a power (ERG) that a slow controller moves so the rider's pulse
 * settles in the chosen value. Heart rate lags power by 30–60 s, so the controller looks at where the pulse is
 * heading (trend over the last half minute), corrects at most every 20 s and in small steps.
 */

export interface HrControlState {
  /** Power the trainer should hold now. */
  watts: number;
  lastStepAt: number;
  /** Recent pulse readings (oldest first), for the trend. */
  history: Array<{ at: number; bpm: number }>;
  /** Since when the power sits at a bound while the pulse stays on the wrong side of the target. */
  pinned?: { side: 'ceiling' | 'floor'; since: number } | null;
}

export interface HrPowerBounds {
  floor: number;
  ceiling: number;
}

export const HR_STEP_MS = 20_000;
/** Pinned at a bound this long → the target is out of reach for the allowed power. */
export const HR_OUT_OF_REACH_MS = 120_000;
/** No fresh pulse for this long → hold the power instead of guessing. */
export const HR_LOST_MS = 10_000;
const HISTORY_MS = 30_000;
const LOOKAHEAD_SEC = 30;
const DEADBAND_BPM = 2;
const WATTS_PER_BPM = 0.5;
const MAX_UP_WATTS = 5;
/** Coming down may be faster than going up: a pulse far over the target is the case to fix first. */
const MAX_DOWN_WATTS = 10;

export const DEFAULT_HR_TARGET_BPM = 130;
export const HR_TARGET_LIMITS = { min: 90, max: 185 } as const;

/** Mid zone 2 from the threshold heart rate (LTHR × 0.77), else a common easy pulse. */
export function defaultHrTarget(lthrBpm: number | null | undefined): number {
  return lthrBpm ? Math.round(lthrBpm * 0.77) : DEFAULT_HR_TARGET_BPM;
}

export const clampHrTarget = (bpm: number) => Math.max(HR_TARGET_LIMITS.min, Math.min(HR_TARGET_LIMITS.max, Math.round(bpm)));

/** Power the controller may use: 40–85 % FTP, so a lost or wild pulse cannot push the rider into threshold work. */
export function hrPowerBounds(ftpWatts: number | null): HrPowerBounds {
  return ftpWatts ? { floor: Math.round(ftpWatts * 0.4), ceiling: Math.round(ftpWatts * 0.85) } : { floor: 60, ceiling: 220 };
}

/**
 * Starts from the power ridden now (switching from ERG mid-ride), else easy at 50 % FTP; the rate limit then makes
 * the first minutes a gentle warm-up ramp. The bounds are applied on the first step.
 */
export function startHrControl(ftpWatts: number | null, nowMs: number, currentWatts?: number | null): HrControlState {
  return { watts: currentWatts ?? (ftpWatts ? Math.round(ftpWatts * 0.5) : 100), lastStepAt: nowMs, history: [] };
}

/** Beats per second over the history (least squares), or 0 with too little of it. */
function trend(history: HrControlState['history']): number {
  const first = history[0];
  const last = history[history.length - 1];
  if (!first || !last || last.at - first.at < HISTORY_MS / 2) return 0;
  const meanAt = history.reduce((sum, p) => sum + p.at, 0) / history.length;
  const meanBpm = history.reduce((sum, p) => sum + p.bpm, 0) / history.length;
  let num = 0;
  let den = 0;
  for (const p of history) {
    num += (p.at - meanAt) * (p.bpm - meanBpm);
    den += (p.at - meanAt) ** 2;
  }
  return den ? (num / den) * 1000 : 0;
}

/** One controller tick (call about once a second with the live pulse, null when there is none). */
export function stepHrControl(
  state: HrControlState,
  input: { nowMs: number; bpm: number | null; targetBpm: number; bounds: HrPowerBounds },
): HrControlState {
  const next = control(state, input);
  return { ...next, pinned: pinnedAt(state.pinned ?? null, next.watts, input) };
}

/** The target the allowed power cannot reach: the cockpit says so instead of the usual hint. */
export function hrOutOfReach(state: HrControlState | null, nowMs: number): 'ceiling' | 'floor' | null {
  const pinned = state?.pinned;
  return pinned && nowMs - pinned.since >= HR_OUT_OF_REACH_MS ? pinned.side : null;
}

function pinnedAt(
  previous: HrControlState['pinned'] | null,
  watts: number,
  { nowMs, bpm, targetBpm, bounds }: { nowMs: number; bpm: number | null; targetBpm: number; bounds: HrPowerBounds },
): HrControlState['pinned'] {
  const side = bpm == null ? null
    : watts >= bounds.ceiling && bpm < targetBpm - DEADBAND_BPM ? 'ceiling'
      : watts <= bounds.floor && bpm > targetBpm + DEADBAND_BPM ? 'floor' : null;
  if (!side) return null;
  return previous?.side === side ? previous : { side, since: nowMs };
}

function control(
  state: HrControlState,
  input: { nowMs: number; bpm: number | null; targetBpm: number; bounds: HrPowerBounds },
): HrControlState {
  const { nowMs, bpm, targetBpm, bounds } = input;
  const history = (bpm != null ? [...state.history, { at: nowMs, bpm }] : state.history).filter((p) => p.at > nowMs - HISTORY_MS);
  const clamped = Math.max(bounds.floor, Math.min(bounds.ceiling, state.watts));
  if (nowMs - state.lastStepAt < HR_STEP_MS) return { ...state, watts: clamped, history };

  const latest = history[history.length - 1];
  if (!latest || nowMs - latest.at > HR_LOST_MS) return { watts: clamped, lastStepAt: nowMs, history };

  const predicted = latest.bpm + trend(history) * LOOKAHEAD_SEC;
  const error = targetBpm - predicted;
  if (Math.abs(error) <= DEADBAND_BPM) return { watts: clamped, lastStepAt: nowMs, history };
  const delta = Math.max(-MAX_DOWN_WATTS, Math.min(MAX_UP_WATTS, Math.round(error * WATTS_PER_BPM)));
  return { watts: Math.max(bounds.floor, Math.min(bounds.ceiling, clamped + delta)), lastStepAt: nowMs, history };
}
