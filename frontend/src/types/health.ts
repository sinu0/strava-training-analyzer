import type { ApiShape, Schemas } from '@/types/schema';
export type HrvTrend = ApiShape<Schemas['HrvTrend'], {
  current: number | null;
  periodAvg: number | null;
  sevenDayAvg: number | null;
  directionCode: string | null;
}>;

export type SleepTrend = ApiShape<Schemas['SleepTrend'], {
  latestScore: number | null;
  avgScore: number | null;
  avgDurationSeconds: number | null;
}>;

export type StressTrend = ApiShape<Schemas['StressTrend'], {
  current: number | null;
  avg: number | null;
}>;

export type RestingHrTrend = ApiShape<Schemas['RestingHrTrend'], {
  current: number | null;
  avg: number | null;
}>;

export type HealthOverview = ApiShape<Schemas['HealthOverview'], {
  latest: {
    date: string;
    restingHrBpm: number | null;
    hrvRmssd: number | null;
    sleepScore: number | null;
    sleepDurationSeconds: number | null;
    deepSleepSeconds: number | null;
    lightSleepSeconds: number | null;
    remSleepSeconds: number | null;
    awakeSleepSeconds: number | null;
    bodyBattery: number | null;
    stressAvg: number | null;
    steps: number | null;
    activeCalories: number | null;
  } | null;
  hrvTrend: HrvTrend;
  sleepTrend: SleepTrend;
  stressTrend: StressTrend;
  restingHrTrend: RestingHrTrend;
}>;

export type HealthDay = ApiShape<Schemas['HealthDay'], {
  restingHrBpm: number | null;
  hrvRmssd: number | null;
  sleepScore: number | null;
  sleepDurationSeconds: number | null;
  deepSleepSeconds: number | null;
  lightSleepSeconds: number | null;
  remSleepSeconds: number | null;
  awakeSleepSeconds: number | null;
  bodyBattery: number | null;
  stressAvg: number | null;
  steps: number | null;
  activeCalories: number | null;
}>;

export type RecoveryStatus = ApiShape<Schemas['RecoveryStatus'], {
  score: number | null;
  availability: 'UNKNOWN' | 'PARTIAL' | 'AVAILABLE';
}>;
