/** One second ridden in heart-rate mode. */
export interface HrModeSample {
  bpm: number | null;
  watts: number | null;
  targetBpm: number;
  /** Within the first minutes after entering heart-rate mode or resuming after a break: the pulse is still coming back. */
  settling?: boolean;
}

export interface HrModeSummary {
  minutes: number;
  /** Share of settled seconds with the pulse within ±3 bpm of the target, 0–100. */
  inTargetPct: number | null;
  avgBpm: number | null;
  firstHalfWatts: number;
  secondHalfWatts: number;
  /**
   * Change of watts per heartbeat from the first to the second settled half (negative = drift), %; null under
   * 20 settled minutes or without pulse. Per beat, so it stays honest when power sat at a bound or the target moved.
   */
  driftPct: number | null;
}

const MIN_SECONDS = 10 * 60;
/** The controller needs a few minutes to bring the pulse up; judge the ride after that. */
export const SETTLE_SECONDS = 5 * 60;
const TOLERANCE_BPM = 3;
const MIN_DRIFT_SECONDS = 20 * 60;

/** Mode of a ride that spent at least half of its time where power targets do not apply (else power compliance stays). */
export const rideControlMode = (hrSeconds: number, routeSeconds: number, riddenSeconds: number): 'hr' | 'route' | undefined => {
  const seconds = hrSeconds + routeSeconds;
  if (seconds === 0 || seconds * 2 < riddenSeconds) return undefined;
  return hrSeconds >= routeSeconds ? 'hr' : 'route';
};

const mean = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);

/** Heart-rate mode ride in numbers: time on the pulse target and power drift between halves; null under 10 minutes. */
export function hrModeSummary(samples: HrModeSample[]): HrModeSummary | null {
  if (samples.length < MIN_SECONDS) return null;
  // the per-sample flag also covers re-settling after a pause; traces saved before it existed skip the first minutes
  const flagged = samples.some((s) => s.settling != null);
  const settled = flagged ? samples.filter((s) => !s.settling) : samples.slice(SETTLE_SECONDS);
  const withPulse = settled.filter((s): s is HrModeSample & { bpm: number } => s.bpm != null);
  const half = Math.floor(settled.length / 2);
  const pedalled = (part: HrModeSample[]) => part.map((s) => s.watts).filter((w): w is number => w != null && w > 0);
  const first = mean(pedalled(settled.slice(0, half)));
  const second = mean(pedalled(settled.slice(half)));
  if (first == null || second == null) return null;
  const avgBpm = mean(withPulse.map((s) => s.bpm));
  const perBeat = (part: HrModeSample[]) => {
    const both = part.filter((s) => s.bpm != null && s.bpm > 0 && s.watts != null && s.watts > 0);
    return both.length ? both.reduce((sum, s) => sum + s.watts!, 0) / both.reduce((sum, s) => sum + s.bpm!, 0) : null;
  };
  const firstPerBeat = perBeat(settled.slice(0, half));
  const secondPerBeat = perBeat(settled.slice(half));
  const driftPct = settled.length >= MIN_DRIFT_SECONDS && firstPerBeat != null && secondPerBeat != null
    ? Math.round(((secondPerBeat - firstPerBeat) / firstPerBeat) * 1000) / 10 : null;
  return {
    minutes: Math.round(samples.length / 60),
    inTargetPct: withPulse.length ? Math.round((withPulse.filter((s) => Math.abs(s.bpm - s.targetBpm) <= TOLERANCE_BPM).length / withPulse.length) * 100) : null,
    avgBpm: avgBpm == null ? null : Math.round(avgBpm),
    firstHalfWatts: Math.round(first),
    secondHalfWatts: Math.round(second),
    driftPct,
  };
}
