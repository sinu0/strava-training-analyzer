import type { PersonalRecord } from '@/hooks/usePersonalRecords';
import type { StreakCalendar, StreakStats } from '@/hooks/useStreak';
import type { ActivitySummary } from '@/types/activity';
import type { Achievement, FtpProgress, ReadinessData, WeeklySummary } from '@/types/analytics';
import type { WeeklyMmp } from '@/types/power';
import type { AthleteProfile } from '@/types/profile';
import { localDate } from '@/utils/localDate';

/** Demo data for /profile: a 78 kg amateur road rider, FTP 265 W. Dates are relative to the real today. */
function daysAgo(days: number): Date {
  const date = new Date();
  date.setHours(9, 0, 0, 0);
  date.setDate(date.getDate() - days);
  return date;
}

export const athleteProfile: AthleteProfile = {
  id: 'athlete-1', name: 'Kamil Nowak', email: null,
  ftpWatts: 265, lthrBpm: 168, maxHrBpm: 188, restingHrBpm: 47, weightKg: 77.4, dateOfBirth: '1988-04-12',
  heightCm: 178, sex: 'MALE',
  stravaConnected: true, stravaAthleteId: 12345678, currentZones: [],
  createdAt: '2023-03-02T10:00:00Z', updatedAt: '2026-10-30T10:00:00Z',
};

export const newAthleteProfile: AthleteProfile = {
  ...athleteProfile, name: 'Kamil Nowak', ftpWatts: null, lthrBpm: null, maxHrBpm: null, restingHrBpm: null,
  weightKg: null, stravaConnected: false, stravaAthleteId: null, createdAt: new Date().toISOString(),
};

const RIDE_NAMES = ['Poranna jazda', 'Interwały 4×8 min', 'Długa jazda w Beskidy', 'Spokojna regeneracja', 'Sweet spot 3×15', 'Wieczorny objazd jeziora'];

export const recentActivities: ActivitySummary[] = Array.from({ length: 36 }, (_, index) => {
  const long = index % 6 === 2;
  const movingTimeSec = long ? 14400 : 3600 + (index % 4) * 900;
  const avgSpeedMs = long ? 7.6 : 8.4 - (index % 3) * 0.4;
  return {
    id: `act-${index + 1}`, externalId: `${9000000 + index}`, sportType: index % 7 === 3 ? 'VirtualRide' : 'Ride',
    name: RIDE_NAMES[index % RIDE_NAMES.length] ?? 'Jazda', startedAt: daysAgo(index * 2 + 1).toISOString(),
    movingTimeSec, distanceM: Math.round(movingTimeSec * avgSpeedMs), elevationGainM: long ? 1850 : 320 + index * 5,
    avgHeartrate: 138 + (index % 5) * 4, avgPowerW: 178 + (index % 5) * 12, avgSpeedMs, calories: Math.round(movingTimeSec * 0.19),
    summaryPolyline: null, photoUrls: null, trainingScore: 60 + (index % 5) * 15, segmentCount: 4, newRecordCount: index === 2 ? 2 : 0,
  };
});

export const weeklySummaries: WeeklySummary[] = Array.from({ length: 12 }, (_, index) => {
  const hours = 7 + Math.round(Math.sin(index) * 2);
  return {
    weekStart: localDate(daysAgo(index * 7)), activityCount: 4 + (index % 3),
    totalDistanceM: hours * 29000, totalTimeSec: hours * 3600, totalElevationM: hours * 210, totalTss: hours * 58,
  };
});

export const ftpProgress: FtpProgress = {
  currentFtp: 265, trend: 'up', changePercent: 4.3,
  history: [0, 30, 60, 90, 120, 150].map((days, index) => ({ date: localDate(daysAgo(180 - days)), value: 254 + index * 2 })),
};

export const readiness: ReadinessData = {
  availability: 'AVAILABLE', score: 74, level: 'Gotowy', tsb: 6, ctl: 68, atl: 62,
  description: 'Forma rośnie, zmęczenie pod kontrolą.',
};

export const personalRecords: PersonalRecord[] = [
  { id: 'pr-1', recordType: 'BEST_POWER_20MIN', recordValue: 279, activityId: 'act-3', achievedAt: daysAgo(5).toISOString(), previousValue: 271, improvementPercent: 3, label: 'Moc 20 min', unit: 'W' },
  { id: 'pr-2', recordType: 'BEST_POWER_5MIN', recordValue: 338, activityId: 'act-9', achievedAt: daysAgo(40).toISOString(), label: 'Moc 5 min', unit: 'W' },
  { id: 'pr-3', recordType: 'LONGEST_RIDE', recordValue: 182.4, activityId: 'act-15', achievedAt: daysAgo(95).toISOString(), label: 'Najdłuższa jazda', unit: 'km' },
  { id: 'pr-4', recordType: 'MOST_ELEVATION', recordValue: 2640, activityId: 'act-15', achievedAt: daysAgo(95).toISOString(), label: 'Największe przewyższenie', unit: 'm' },
  { id: 'pr-5', recordType: 'FASTEST_AVG_SPEED', recordValue: 34.8, activityId: 'act-21', achievedAt: daysAgo(120).toISOString(), label: 'Najwyższa średnia', unit: 'km/h' },
  { id: 'pr-6', recordType: 'HIGHEST_TSS', recordValue: 312, activityId: 'act-15', achievedAt: daysAgo(95).toISOString(), label: 'Najwyższy TSS', unit: '' },
];

export const achievements: Achievement[] = [
  { id: 'a-1', name: 'Pierwsza setka', description: 'Przejedź 100 km w jednej jeździe', icon: '💯', type: 'DISTANCE', unlocked: true, unlockedAt: daysAgo(300).toISOString() },
  { id: 'a-2', name: 'Góral', description: '2000 m przewyższenia w jednej jeździe', icon: '⛰️', type: 'ELEVATION', unlocked: true, unlockedAt: daysAgo(95).toISOString() },
  { id: 'a-3', name: 'Seria 8 tygodni', description: 'Trenuj co tydzień przez 8 tygodni', icon: '🔥', type: 'STREAK', unlocked: true, unlockedAt: daysAgo(14).toISOString() },
  { id: 'a-4', name: '10 000 km', description: 'Przejedź 10 000 km w sezonie', icon: '🌍', type: 'DISTANCE', unlocked: false },
];

export function streakCalendar(): StreakCalendar {
  const year = new Date().getFullYear();
  const start = new Date(year, 0, 1);
  return {
    year,
    weeks: Array.from({ length: 53 }, (_, week) => ({
      days: Array.from({ length: 7 }, (_, day) => {
        const date = new Date(start);
        date.setDate(start.getDate() + week * 7 + day);
        const level = date > new Date() ? 0 : (week * 7 + day) % 3 === 0 ? 0 : ((week + day) % 4) + 1;
        return { date: localDate(date), level };
      }),
    })),
  };
}

export const streakStats: StreakStats = { currentStreak: 9, longestStreak: 23, totalActiveDays: 176 };

export function weeklyMmp(): WeeklyMmp[] {
  return Array.from({ length: 12 }, (_, index) => ({
    weekLabel: `T${index + 1}`, weekStart: localDate(daysAgo((11 - index) * 7)),
    bestEfforts: { '5s': 920 + index * 4, '1min': 520 + index * 2, '5min': 320 + index, '20min': 262 + index, '60min': 238 + index },
  }));
}

/** The 12-week window ProfilePage passes to MmpTrendChart. */
export function mmpRange() {
  const to = new Date();
  const from = new Date();
  from.setDate(to.getDate() - 7 * 12);
  return { from: localDate(from), to: localDate(to) };
}

/**
 * Seeds for every query of /profile: `useProfile`, `useFtpProgress()`, `useWeeklySummaries(12)`, `useReadiness`,
 * `useRecentActivities(200)`, `useStreakCalendar(year)`, `useStreakStats`, `useAchievements`, `usePersonalRecords`, `useWeeklyMmp`.
 */
export function profileQueries(empty = false): Array<[readonly unknown[], unknown]> {
  const { from, to } = mmpRange();
  const year = new Date().getFullYear();
  return [
    [['profile'], empty ? newAthleteProfile : athleteProfile],
    [['ftpProgress', undefined, undefined], empty ? { currentFtp: null, trend: 'stagnant', changePercent: 0, history: [] } : ftpProgress],
    [['weeklySummaries', 12], empty ? [] : weeklySummaries],
    [['readiness'], empty ? { availability: 'UNKNOWN' } : readiness],
    [['recentActivities', 200], empty ? [] : recentActivities],
    [['streak-calendar', year], empty ? { year, weeks: [] } : streakCalendar()],
    [['streak-stats'], empty ? { currentStreak: 0, longestStreak: 0, totalActiveDays: 0 } : streakStats],
    [['achievements'], empty ? achievements.map(achievement => ({ ...achievement, unlocked: false, unlockedAt: undefined })) : achievements],
    [['personal-records'], empty ? [] : personalRecords],
    [['weeklyMmp', from, to], empty ? [] : weeklyMmp()],
  ];
}
