import type { WeeklyMmp } from '@/types/power';

export const demoMmpRange = { from: '2026-09-01', to: '2026-11-09' };

/** Ten weeks of best efforts; week 6 has no long ride, so 60min is missing there. */
export const demoWeeklyMmp: WeeklyMmp[] = Array.from({ length: 10 }, (_, i) => {
  const weekStart = new Date(Date.UTC(2026, 8, 7 + i * 7)).toISOString().slice(0, 10);
  const bestEfforts: Record<string, number> = {
    '5s': 905 + ((i * 37) % 60),
    '1min': 392 + i * 3,
    '5min': 288 + i * 2,
    '20min': 251 + i * 2,
  };
  if (i !== 5) bestEfforts['60min'] = 221 + i * 2;
  return { weekLabel: `W${37 + i}`, weekStart, bestEfforts };
});

export const weeklyMmpKey = ['weeklyMmp', demoMmpRange.from, demoMmpRange.to] as const;
