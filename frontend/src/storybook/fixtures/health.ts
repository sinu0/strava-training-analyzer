import type { HealthDay, HealthOverview, RecoveryStatus } from '@/types/health';
import { localDate } from '@/utils/localDate';

/** Demo data for /health (hooks/useHealth). The page asks for the last 30 days relative to the real "today". */
function range() {
  const today = new Date();
  const from = new Date(today);
  from.setDate(from.getDate() - 30);
  return { from: localDate(from), to: localDate(today), today };
}

export function healthTimeline(): HealthDay[] {
  const { today } = range();
  return Array.from({ length: 31 }, (_, index) => {
    const date = new Date(today);
    date.setDate(date.getDate() - 30 + index);
    const sleep = 25200 + Math.round(Math.sin(index / 2) * 2400);
    return {
      date: localDate(date),
      restingHrBpm: 48 + Math.round(Math.cos(index / 3) * 2),
      hrvRmssd: 62 + Math.round(Math.sin(index / 4) * 7),
      sleepScore: 74 + Math.round(Math.sin(index / 2) * 9),
      sleepDurationSeconds: sleep,
      deepSleepSeconds: Math.round(sleep * 0.18),
      lightSleepSeconds: Math.round(sleep * 0.52),
      remSleepSeconds: Math.round(sleep * 0.23),
      awakeSleepSeconds: Math.round(sleep * 0.07),
      bodyBattery: 70 + Math.round(Math.cos(index / 2) * 15),
      stressAvg: 28 + Math.round(Math.sin(index) * 6),
      steps: 7800 + index * 40,
      activeCalories: 620 + Math.round(Math.sin(index) * 250),
    };
  });
}

export function healthOverview(): HealthOverview {
  const days = healthTimeline();
  return {
    latest: days[days.length - 1] ?? null,
    hrvTrend: { current: 66, periodAvg: 62, sevenDayAvg: 64, direction: 'rosnący', directionCode: 'RISING' },
    sleepTrend: { latestScore: 81, avgScore: 76, avgDurationSeconds: 25560 },
    stressTrend: { current: 24, avg: 29 },
    restingHrTrend: { current: 47, avg: 49, direction: 'malejący', directionCode: 'FALLING' },
  };
}

export const recoveryStatus: RecoveryStatus = {
  score: 78,
  availability: 'AVAILABLE',
  level: 'Dobra regeneracja',
  description: 'HRV powyżej średniej, tętno spoczynkowe niskie — dzień na jakościowy trening.',
  alerts: [],
};

export const emptyHealthOverview: HealthOverview = {
  latest: null,
  hrvTrend: { current: null, periodAvg: null, sevenDayAvg: null, direction: 'stabilny', directionCode: 'FLAT' },
  sleepTrend: { latestScore: null, avgScore: null, avgDurationSeconds: null },
  stressTrend: { current: null, avg: null },
  restingHrTrend: { current: null, avg: null, direction: 'stabilny', directionCode: 'FLAT' },
};

export const unknownRecovery: RecoveryStatus = { score: null, availability: 'UNKNOWN', level: 'Brak danych', description: 'Zsynchronizuj dane zdrowotne, aby ocenić regenerację.', alerts: [] };

/** Keys mirror hooks/useHealth.ts (overview 30 days, timeline from/to, recovery). */
export function healthQueries(empty = false): Array<[readonly unknown[], unknown]> {
  const { from, to } = range();
  return [
    [['healthOverview', 30], empty ? emptyHealthOverview : healthOverview()],
    [['healthTimeline', from, to], empty ? [] : healthTimeline()],
    [['recoveryStatus'], empty ? unknownRecovery : recoveryStatus],
  ];
}
