import type { DurabilityInsight, FtpProgress, PeriodSummary, PmcData, PowerCurve } from '@/types/analytics';
import type { ApiShape, Schemas } from '@/types/schema';

export type PeriodComparison = ApiShape<Schemas['PeriodComparisonDto'], {
  period1: PeriodSummary;
  period2: PeriodSummary;
  availability: 'UNKNOWN' | 'PARTIAL' | 'AVAILABLE';
}>;

export type LoadAnalytics = ApiShape<Schemas['LoadAnalyticsDto'], {
  availability: 'UNKNOWN' | 'PARTIAL' | 'AVAILABLE';
  coverage?: number | null;
  temporalCoverage?: number | null;
  asOf?: string | null;
  points: PmcData[];
}>;

export type PowerAnalytics = ApiShape<Schemas['PowerAnalyticsDto'], {
  availability: 'UNKNOWN' | 'PARTIAL' | 'AVAILABLE';
  curve: PowerCurve;
  ftp?: FtpProgress | null;
  durability?: DurabilityInsight | null;
}>;
