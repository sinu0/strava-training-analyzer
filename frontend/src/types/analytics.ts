import type { ApiShape, Schemas } from '@/types/schema';
export type PmcData = ApiShape<Schemas['PmcDataDto'], {
  ctl: number | null;
  atl: number | null;
  tsb: number | null;
  ctlDelta: number | null;
  atlDelta: number | null;
  tsbDelta: number | null;
}>;

export type PowerCurve = ApiShape<Schemas['PowerCurveDto'], {
  efforts: Record<number, number>;
  source?: string;
  measuredActivities?: number;
  estimatedActivities?: number;
  unknownSourceActivities?: number;
}>;

export type WeeklySummary = ApiShape<Schemas['WeeklySummaryDto'], {
  /** null when a ride day of the week has no TSS (no power, HR or FTP): unknown, never 0 */
  totalTss: number | null;
}>;

export type PeriodSummary = ApiShape<Schemas['PeriodSummaryDto']>;

export type WeatherData = ApiShape<Schemas['WeatherDto']>;

/** The API answers a failed fetch with a description and warnings but no numbers: that is no weather, not 0 °C. */
export function toWeatherData(raw: Partial<WeatherData> | null | undefined): WeatherData | null {
  return raw?.temperature == null ? null : (raw as WeatherData);
}

export type WeatherLocation = ApiShape<Schemas['WeatherLocationDto']>;

export type HourScore = ApiShape<Schemas['HourScore'], {
  sunrise?: string;
  sunset?: string;
}>;

export type GradientDay = ApiShape<Schemas['GradientDay'], {
  /** absent when the provider had no value for the day */
  tempMin?: number;
  tempMax?: number;
  precipitationSum?: number;
  windSpeedMax?: number;
  weatherCode?: number;
  weatherDescription?: string;
  /** absent when no two-hour window could be scored */
  bestWindowScore?: number | null;
  hourlyScores: HourScore[];
}>;

export type WeatherGradient = ApiShape<Schemas['WeatherGradientDto'], {
  /** null when current weather could not be fetched (see `toWeatherData`) */
  current: WeatherData | null;
  days: GradientDay[];
}>;

export interface WeatherScoringProfile {
  rideWindowStartHour: number;
  rideWindowEndHour: number;
  idealTemperatureMin: number;
  idealTemperatureMax: number;
  acceptableTemperatureMin: number;
  acceptableTemperatureMax: number;
  comfortableWindMax: number;
  riskyWindMax: number;
  drizzleMmMax: number;
  rainMmMax: number;
  temperatureWeight: number;
  windWeight: number;
  precipitationWeight: number;
  conditionWeight: number;
}

export type FtpProgress = ApiShape<Schemas['FtpProgressDto'], {
  /** the profile FTP; null when the athlete has not set one */
  currentFtp: number | null;
  /** power-curve estimate from the last 90 days — a suggestion, never the FTP */
  estimatedFtp?: number | null;
  trend: 'up' | 'down' | 'stagnant';
  history: { date: string; value: number }[];
}>;

export type ReadinessData = ApiShape<Schemas['ReadinessDto'], {
  availability?: 'AVAILABLE' | 'PARTIAL' | 'UNKNOWN';
  score?: number | null;
  level?: string | null;
  tsb?: number | null;
  ctl?: number | null;
  atl?: number | null;
  description?: string;
  dayType?: string;
  dayLabel?: string;
  dayFocus?: string;
  sessionVariants?: ReadinessSessionVariant[];
  tomorrowHint?: string;
  bestQualityWindowLabel?: string;
  qualityWindowSummary?: string;
  qualityWindows?: ReadinessQualityWindow[];
  healthSignals?: ReadinessHealthSignals;
  checkIn?: ReadinessCheckIn;
}>;

export type ReadinessQualityWindow = ApiShape<Schemas['ReadinessWindowDto']>;

export type ReadinessSessionVariant = ApiShape<Schemas['ReadinessSessionVariantDto']>;

export type ReadinessHealthSignals = ApiShape<Schemas['ReadinessHealthSignalsDto'], {
  sleepScore?: number | null;
  bodyBattery?: number | null;
  restingHrBpm?: number | null;
  restingHrDelta?: number | null;
}>;

export type ReadinessCheckIn = ApiShape<Schemas['ReadinessCheckInDto'], {
  updatedAt?: string | null;
}>;

export type SaveReadinessCheckInInput = ApiShape<Schemas['SaveReadinessCheckInRequest']>;

export type DurabilityWorkout = ApiShape<Schemas['DurabilityWorkoutDto'], {
  tss?: number | null;
  aerobicDecoupling?: number | null;
  powerFade?: number | null;
  durabilityScore?: number | null;
}>;

export type DurabilityInsight = ApiShape<Schemas['DurabilityInsightDto'], {
  workouts: DurabilityWorkout[];
}>;

export type Achievement = ApiShape<Schemas['AchievementDto'], {
  unlockedAt?: string;
}>;
