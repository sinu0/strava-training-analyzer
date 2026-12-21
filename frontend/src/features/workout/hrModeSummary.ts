/** One second ridden in heart-rate mode. */
export interface HrModeSample {
  bpm: number | null;
  watts: number | null;
  targetBpm: number;
}

export interface HrModeSummary {
  minutes: number;
  /** Share of settled seconds with the pulse within ±3 bpm of the target, 0–100. */
  inTargetPct: number | null;
  avgBpm: number | null;
  firstHalfWatts: number;
  secondHalfWatts: number;
  /** Power change from the first to the second half at the held pulse (negative = drift), %. */
  driftPct: number;
}

const MIN_SECONDS = 10 * 60;
/** The controller needs a few minutes to bring the pulse up; judge the ride after that. */
const SETTLE_SECONDS = 5 * 60;
const TOLERANCE_BPM = 3;

const mean = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);

/** Heart-rate mode ride in numbers: time on the pulse target and power drift between halves; null under 10 minutes. */
export function hrModeSummary(samples: HrModeSample[]): HrModeSummary | null {
  if (samples.length < MIN_SECONDS) return null;
  const settled = samples.slice(SETTLE_SECONDS);
  const withPulse = settled.filter((s): s is HrModeSample & { bpm: number } => s.bpm != null);
  const half = Math.floor(settled.length / 2);
  const pedalled = (part: HrModeSample[]) => part.map((s) => s.watts).filter((w): w is number => w != null && w > 0);
  const first = mean(pedalled(settled.slice(0, half)));
  const second = mean(pedalled(settled.slice(half)));
  if (first == null || second == null) return null;
  const avgBpm = mean(withPulse.map((s) => s.bpm));
  return {
    minutes: Math.round(samples.length / 60),
    inTargetPct: withPulse.length ? Math.round((withPulse.filter((s) => Math.abs(s.bpm - s.targetBpm) <= TOLERANCE_BPM).length / withPulse.length) * 100) : null,
    avgBpm: avgBpm == null ? null : Math.round(avgBpm),
    firstHalfWatts: Math.round(first),
    secondHalfWatts: Math.round(second),
    driftPct: Math.round(((second - first) / first) * 1000) / 10,
  };
}
