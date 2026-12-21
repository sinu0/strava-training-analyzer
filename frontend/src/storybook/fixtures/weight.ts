import type { WeightGoal, WeightOverview, WeightRecord } from '@/types/weight';

/** 14 weekly weigh-ins, oldest first (as the API returns them), drifting from 78.4 to 75.1 kg. */
export const weightHistory: WeightRecord[] = [78.4, 78.1, 78.3, 77.8, 77.6, 77.2, 77.4, 76.9, 76.5, 76.6, 76.0, 75.7, 75.4, 75.1].map(
  (weightKg, index) => {
    const date = new Date(Date.UTC(2026, 7, 5 + index * 7));
    const recordedDate = date.toISOString().slice(0, 10);
    return {
      id: `w-${index}`, weightKg, recordedDate, createdAt: `${recordedDate}T06:30:00Z`,
      notes: index === 7 ? 'Po tygodniu w Dolomitach' : null,
    };
  },
);

export const weightGoal: WeightGoal = {
  id: 'goal-1', targetWeightKg: 72, targetDate: '2027-03-01', createdAt: '2026-08-05T06:30:00Z', updatedAt: '2026-08-05T06:30:00Z',
};

export const weightOverview: WeightOverview = {
  currentWeightKg: 75.1, goal: weightGoal, history: weightHistory,
  energyNeedPartial: false, dailyCaloricNeed: 2650, dailyDeficitOrSurplus: 350, weeksRemaining: 16,
  weeklyTrainingCalories: 4200, adjustedDailyTdee: 3250, recommendedDailyCalories: 2900,
  weeklyWeightChange: -0.3, dataConfidence: 'wysoki', dataConfidenceCode: 'HIGH',
};

/** One weigh-in, no goal, no calorie estimates: every derived value is "no data". */
export const weightOverviewSparse: WeightOverview = {
  currentWeightKg: 75.1, goal: null, history: weightHistory.slice(-1),
  energyNeedPartial: false, dailyCaloricNeed: null, dailyDeficitOrSurplus: null, weeksRemaining: null,
  weeklyTrainingCalories: null, adjustedDailyTdee: null, recommendedDailyCalories: null,
  weeklyWeightChange: null, dataConfidence: 'niski', dataConfidenceCode: 'LOW',
};

export const weightOverviewEmpty: WeightOverview = {
  ...weightOverviewSparse, currentWeightKg: null, history: [], dataConfidence: null, dataConfidenceCode: null,
};
