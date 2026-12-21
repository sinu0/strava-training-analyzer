import type { WeightOverview, WeightRecord } from '@/types/weight';

/** Demo data for /weight (hooks/useWeight). A 78 kg rider slowly cutting towards 74 kg. */
const history: WeightRecord[] = Array.from({ length: 20 }, (_, index) => {
  const date = new Date('2026-07-01T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + index * 7);
  const day = date.toISOString().slice(0, 10);
  return {
    id: `weight-${index}`,
    weightKg: Math.round((78.6 - index * 0.17 + Math.sin(index) * 0.3) * 10) / 10,
    recordedDate: day,
    notes: index === 12 ? 'Po obozie w górach' : null,
    createdAt: `${day}T07:15:00Z`,
  };
});

export const weightOverview: WeightOverview = {
  currentWeightKg: history[history.length - 1]?.weightKg ?? null,
  goal: { id: 'goal-1', targetWeightKg: 74, targetDate: '2027-03-01', createdAt: '2026-07-01T08:00:00Z', updatedAt: '2026-07-01T08:00:00Z' },
  energyNeedPartial: false, dailyCaloricNeed: 2650,
  dailyDeficitOrSurplus: -350,
  weeksRemaining: 16,
  history,
  weeklyTrainingCalories: 5400,
  adjustedDailyTdee: 3420,
  recommendedDailyCalories: 3070,
  weeklyWeightChange: -0.2,
  dataConfidence: 'wysoki', dataConfidenceCode: 'HIGH',
};

export const emptyWeightOverview: WeightOverview = {
  currentWeightKg: null, goal: null, energyNeedPartial: false, dailyCaloricNeed: null, dailyDeficitOrSurplus: null, weeksRemaining: null,
  history: [], weeklyTrainingCalories: null, adjustedDailyTdee: null, recommendedDailyCalories: null,
  weeklyWeightChange: null, dataConfidence: null, dataConfidenceCode: null,
};

/** Key mirrors hooks/useWeight.ts `useWeightOverview`. */
export const weightQueries = (overview: WeightOverview = weightOverview): Array<[readonly unknown[], unknown]> => [
  [['weightOverview'], overview],
];
