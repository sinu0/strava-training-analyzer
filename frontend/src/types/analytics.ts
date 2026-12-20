export interface PmcData {
  date: string;
  ctl: number | null;
  atl: number | null;
  tsb: number | null;
  ctlDelta: number | null;
  atlDelta: number | null;
  tsbDelta: number | null;
}

export interface PowerCurve {
  efforts: Record<number, number>;
  source?: string;
  measuredActivities?: number;
  estimatedActivities?: number;
  unknownSourceActivities?: number;
}

export interface WeeklySummary {
  weekStart: string;
  activityCount: number;
  totalDistanceM: number;
  totalTimeSec: number;
  totalElevationM: number;
  totalTss: number;
}

export interface PeriodSummary {
  period?: string;
  from: string;
  to: string;
  activityCount: number;
  totalDistanceM: number;
  totalTimeSec: number;
  totalElevationM: number;
}

export interface WeatherData {
  temperature: number;
  windSpeed: number;
  precipitation: number;
  weatherCode: number;
  weatherDescription: string;
  outdoorScore: number;
  warnings: string[];
}

/** The API answers a failed fetch with a description and warnings but no numbers: that is no weather, not 0 °C. */
export function toWeatherData(raw: Partial<WeatherData> | null | undefined): WeatherData | null {
  return raw?.temperature == null ? null : (raw as WeatherData);
}

export interface WeatherLocation {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  active: boolean;
}

export interface HourScore {
  hour: string;
  score: number;
  temperature: number;
  windSpeed: number;
  precipitation: number;
  weatherCode: number;
  humidity?: number;
  sunrise?: string;
  sunset?: string;
}

export interface GradientDay {
  date: string;
  dailyScore: number;
  bestWindowStart: string;
  bestWindowEnd: string;
  bestWindowScore: number;
  /** absent when the provider had no value for the day */
  tempMin?: number;
  tempMax?: number;
  precipitationSum?: number;
  windSpeedMax?: number;
  weatherCode?: number;
  weatherDescription?: string;
  hourlyScores: HourScore[];
}

export interface WeatherGradient {
  locationName: string;
  /** null when current weather could not be fetched (see `toWeatherData`) */
  current: WeatherData | null;
  days: GradientDay[];
}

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

export interface FtpProgress {
  currentFtp: number | null;
  trend: 'up' | 'down' | 'stagnant';
  changePercent: number;
  history: { date: string; value: number }[];
}

export interface ReadinessData {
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
}

export interface ReadinessQualityWindow {
  date: string;
  label: string;
  score: number;
  recommendation: string;
  focus: string;
}

export interface ReadinessSessionVariant {
  title: string;
  durationMinutes: number;
  targetPower: string;
  targetTss: number;
  fuelingHint: string;
  recoveryHint: string;
}

export interface ReadinessHealthSignals {
  sourceDate: string;
  sleepScore?: number | null;
  bodyBattery?: number | null;
  restingHrBpm?: number | null;
  restingHrDelta?: number | null;
  scoreAdjustment: number;
}

export interface ReadinessCheckIn {
  date: string;
  sleepQuality: number;
  legFreshness: number;
  motivation: number;
  soreness: number;
  scoreAdjustment: number;
  updatedAt?: string | null;
}

export interface SaveReadinessCheckInInput {
  sleepQuality: number;
  legFreshness: number;
  motivation: number;
  soreness: number;
}

export interface DurabilityWorkout {
  activityId: string;
  date: string;
  name: string;
  durationMin: number;
  tss?: number | null;
  aerobicDecoupling?: number | null;
  powerFade?: number | null;
  durabilityScore?: number | null;
}

export interface DurabilityInsight {
  trend: string;
  label: string;
  description: string;
  avgAerobicDecoupling: number;
  avgPowerFade: number;
  avgDurabilityScore: number;
  workouts: DurabilityWorkout[];
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  type: string;
  unlocked: boolean;
  unlockedAt?: string;
}
