import type { PersonalRecord } from '@/hooks/usePersonalRecords';
import type { StreakCalendar, StreakStats } from '@/hooks/useStreak';
import type { ActivitySummary } from '@/types/activity';
import type { Achievement, ReadinessData, WeeklySummary } from '@/types/analytics';

/** Demo data for the profile page. Dates are relative to today: the widgets show "the last N weeks". */
const DAY = 24 * 60 * 60 * 1000;

function daysAgo(days: number) {
  const date = new Date(Date.now() - days * DAY);
  date.setHours(7, 15, 0, 0);
  return date.toISOString();
}

function isoDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function ride(id: number, days: number, name: string, km: number, minutes: number, extra: Partial<ActivitySummary> = {}): ActivitySummary {
  return {
    id: `act-${id}`,
    externalId: `1290${id}`,
    sportType: 'cycling',
    name,
    startedAt: daysAgo(days),
    movingTimeSec: minutes * 60,
    distanceM: km * 1000,
    elevationGainM: Math.round(km * 6),
    avgHeartrate: 142,
    avgPowerW: 196,
    avgSpeedMs: (km * 1000) / (minutes * 60),
    calories: Math.round(minutes * 11),
    ...extra,
  };
}

export const recentRides: ActivitySummary[] = [
  ride(1, 1, 'Interwały 4×8 min', 38.2, 75, { photoUrls: ['/illustrations/home-progress.jpg'] }),
  ride(2, 3, 'Spokojna regeneracja', 25.4, 60),
  ride(3, 5, 'Długa niedziela — Kampinos', 112.6, 245, { photoUrls: ['/illustrations/home-block.jpg', '/illustrations/home-weather.jpg'] }),
  ride(4, 8, 'Tempo nad Wisłą', 54.0, 110),
  ride(5, 10, 'Zwift — Sweet Spot', 41.8, 80, { sportType: 'VirtualRide' }),
  ride(6, 12, 'Sobotnia grupa', 86.3, 175, { photoUrls: ['/illustrations/home-readiness.jpg'] }),
  ride(7, 15, 'Podjazdy Góra Kalwaria', 72.1, 160),
  ride(8, 19, 'Regeneracja', 22.0, 50),
  ride(9, 22, 'Długa niedziela', 98.4, 215),
];

export const achievements: Achievement[] = [
  { id: 'weekly-100km', name: '100 km w tygodniu', description: 'Przejedź 100 km w jednym tygodniu.', icon: '🚴', type: 'DISTANCE', unlocked: true, unlockedAt: '2026-04-12' },
  { id: 'weekly-200km', name: '200 km w tygodniu', description: 'Przejedź 200 km w jednym tygodniu.', icon: '🛣️', type: 'DISTANCE', unlocked: true, unlockedAt: '2026-07-06' },
  { id: 'streak-7days', name: 'Tydzień z rzędu', description: 'Trenuj 7 dni z rzędu.', icon: '🔥', type: 'STREAK', unlocked: true, unlockedAt: '2026-05-18' },
  { id: 'ftp-250', name: 'FTP 250 W', description: 'Osiągnij FTP 250 W.', icon: '⚡', type: 'FTP', unlocked: false },
  { id: 'elevation-10000m', name: '10 000 m w górę', description: 'Zbierz 10 000 m przewyższenia.', icon: '⛰️', type: 'ELEVATION', unlocked: false },
  { id: 'consistency-12w', name: 'Regularność', description: '12 tygodni z co najmniej 3 jazdami.', icon: '📅', type: 'CONSISTENCY', unlocked: false },
];

export const personalRecords: PersonalRecord[] = [
  { id: 'pr-1', recordType: 'BEST_POWER_5MIN', recordValue: 312, activityId: 'act-1', achievedAt: daysAgo(1), previousValue: 298, improvementPercent: 4.7, label: 'Moc 5 min', unit: 'W' },
  { id: 'pr-2', recordType: 'BEST_POWER_20MIN', recordValue: 268, activityId: 'act-4', achievedAt: daysAgo(8), label: 'Moc 20 min', unit: 'W' },
  { id: 'pr-3', recordType: 'LONGEST_RIDE', recordValue: 112.6, activityId: 'act-3', achievedAt: daysAgo(5), previousValue: 104.2, improvementPercent: 8.1, label: 'Najdłuższa jazda', unit: 'km' },
  { id: 'pr-4', recordType: 'MOST_ELEVATION', recordValue: 1240, activityId: 'act-7', achievedAt: daysAgo(15), label: 'Przewyższenie', unit: 'm' },
  { id: 'pr-5', recordType: 'FASTEST_AVG_SPEED', recordValue: 32.4, activityId: 'act-6', achievedAt: daysAgo(12), label: 'Średnia prędkość', unit: 'km/h' },
  { id: 'pr-6', recordType: 'HIGHEST_TSS', recordValue: 214, activityId: 'act-3', achievedAt: daysAgo(5), label: 'TSS jednej jazdy', unit: '' },
];

const WEEKLY_KM = [142, 188, 96, 210, 175, 64, 158, 201, 133, 180, 120, 90];

/** Twelve weeks, newest first, as the API returns them. */
export const weeklySummaries: WeeklySummary[] = WEEKLY_KM.map((km, index) => {
  const monday = new Date();
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) - index * 7);
  return {
    weekStart: isoDate(monday),
    activityCount: Math.max(2, Math.round(km / 40)),
    totalDistanceM: km * 1000,
    totalTimeSec: Math.round((km / 27) * 3600),
    totalElevationM: Math.round(km * 7.5),
    totalTss: Math.round(km * 2.1),
  };
});

export const readiness: ReadinessData = { availability: 'AVAILABLE', score: 78, level: 'GOOD', tsb: 6.4, ctl: 71.2, atl: 64.8 };
export const readinessMissing: ReadinessData = { availability: 'UNKNOWN', score: null, tsb: null, ctl: null, atl: null };

export const streakStats: StreakStats = { currentStreak: 4, longestStreak: 19, totalActiveDays: 186 };

/** A year of weeks from the Monday before 1 January; activity levels (0–4) follow a fixed pattern. */
export function streakCalendar(year = new Date().getFullYear()): StreakCalendar {
  const start = new Date(year, 0, 1);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return {
    year,
    weeks: Array.from({ length: 53 }, (_, week) => ({
      days: Array.from({ length: 7 }, (_, day) => ({
        date: isoDate(new Date(start.getFullYear(), start.getMonth(), start.getDate() + week * 7 + day)),
        level: (week * 3 + day * 5) % 7 > 2 ? ((week + day) % 4) + 1 : 0,
      })),
    })),
  };
}
