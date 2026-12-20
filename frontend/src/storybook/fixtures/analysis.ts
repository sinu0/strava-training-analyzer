import type { LoadAnalytics, PeriodComparison, PowerAnalytics } from '@/features/analysis/types';
import type { PmcData } from '@/types/analytics';

/** Demo data for Analysis (compare / load / power tabs). The page's default 84-day range ending 2026-11-11. */
export const ANALYSIS_RANGE = { from: '2026-08-20', to: '2026-11-11' } as const;

/** The previous period AnalysisPage derives from ANALYSIS_RANGE (same length, right before it). */
export const comparisonParams = {
  period1From: ANALYSIS_RANGE.from,
  period1To: ANALYSIS_RANGE.to,
  period2From: '2026-05-28',
  period2To: '2026-08-19',
};

export const periodComparison: PeriodComparison = {
  availability: 'AVAILABLE',
  period1: { from: ANALYSIS_RANGE.from, to: ANALYSIS_RANGE.to, activityCount: 41, totalDistanceM: 2_284_000, totalTimeSec: 302_400, totalElevationM: 21_850 },
  period2: { from: comparisonParams.period2From, to: comparisonParams.period2To, activityCount: 47, totalDistanceM: 2_612_000, totalTimeSec: 331_200, totalElevationM: 26_400 },
};

export const emptyComparison: PeriodComparison = {
  availability: 'UNKNOWN',
  period1: { ...periodComparison.period1, activityCount: 0, totalDistanceM: 0, totalTimeSec: 0, totalElevationM: 0 },
  period2: { ...periodComparison.period2, activityCount: 0, totalDistanceM: 0, totalTimeSec: 0, totalElevationM: 0 },
};

const pmc = (start: string, base: number): PmcData[] => Array.from({ length: 84 }, (_, index) => {
  const date = new Date(`${start}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + index);
  const ctl = base + index * 0.08 + Math.sin(index / 14) * 3;
  const atl = ctl + Math.sin(index / 3.5) * 12;
  return {
    date: date.toISOString().slice(0, 10),
    ctl: Number(ctl.toFixed(1)),
    atl: Number(atl.toFixed(1)),
    tsb: Number((ctl - atl).toFixed(1)),
    ctlDelta: 0.1, atlDelta: 0.4, tsbDelta: -0.3,
  };
});

export const loadAnalytics: LoadAnalytics = {
  ...ANALYSIS_RANGE, availability: 'AVAILABLE', coverage: 0.97, temporalCoverage: 1, asOf: ANALYSIS_RANGE.to, points: pmc(ANALYSIS_RANGE.from, 58),
};

/** Load of the previous period (compare tab, period A). */
export const previousLoadAnalytics: LoadAnalytics = {
  from: comparisonParams.period2From, to: comparisonParams.period2To, availability: 'AVAILABLE', coverage: 1, temporalCoverage: 1,
  asOf: comparisonParams.period2To, points: pmc(comparisonParams.period2From, 52),
};

export const powerAnalytics: PowerAnalytics = {
  ...ANALYSIS_RANGE,
  availability: 'AVAILABLE',
  curve: {
    efforts: { 1: 1_084, 5: 962, 15: 741, 30: 598, 60: 452, 120: 381, 300: 322, 600: 291, 1200: 271, 1800: 259, 3600: 241, 7200: 214 },
    source: 'MEASURED', measuredActivities: 36, estimatedActivities: 4, unknownSourceActivities: 1,
  },
  ftp: { currentFtp: 256, trend: 'up', changePercent: 3.2, history: [] },
  durability: null,
};

/** Verified power of the previous period (compare tab, period A). */
export const previousPowerAnalytics: PowerAnalytics = {
  from: comparisonParams.period2From,
  to: comparisonParams.period2To,
  availability: 'AVAILABLE',
  curve: {
    efforts: { 1: 1_020, 5: 905, 15: 702, 30: 571, 60: 431, 120: 366, 300: 309, 600: 280, 1200: 262, 1800: 251, 3600: 236 },
    source: 'MEASURED', measuredActivities: 40, estimatedActivities: 5, unknownSourceActivities: 2,
  },
  ftp: null,
  durability: null,
};

/** Seeds for the compare/load/power tabs over ANALYSIS_RANGE. */
export const analysisQueries: Array<[readonly unknown[], unknown]> = [
  [['v2', 'analytics', 'compare', comparisonParams], periodComparison],
  [['v2', 'analytics', 'load', ANALYSIS_RANGE.from, ANALYSIS_RANGE.to], loadAnalytics],
  [['v2', 'analytics', 'load', comparisonParams.period2From, comparisonParams.period2To], previousLoadAnalytics],
  [['v2', 'analytics', 'power', ANALYSIS_RANGE.from, ANALYSIS_RANGE.to, false], powerAnalytics],
  [['v2', 'analytics', 'power', comparisonParams.period2From, comparisonParams.period2To, false], previousPowerAnalytics],
];
