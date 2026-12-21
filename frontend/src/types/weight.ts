import type { ApiShape, Schemas } from '@/types/schema';
export type WeightRecord = ApiShape<Schemas['WeightRecordDto'], {
  notes: string | null;
}>;

export type WeightGoal = ApiShape<Schemas['WeightGoalDto']>;

export type WeightOverview = ApiShape<Schemas['WeightOverviewDto'], {
  currentWeightKg: number | null;
  goal: WeightGoal | null;
  dailyCaloricNeed: number | null;
  dailyDeficitOrSurplus: number | null;
  weeksRemaining: number | null;
  history: WeightRecord[];
  weeklyTrainingCalories: number | null;
  adjustedDailyTdee: number | null;
  recommendedDailyCalories: number | null;
  weeklyWeightChange: number | null;
  dataConfidence: string | null;
  dataConfidenceCode: string | null;
}>;

export type AddWeightRequest = ApiShape<Schemas['AddWeightRequest'], {
  notes?: string;
}>;

export type SetWeightGoalRequest = ApiShape<Schemas['SetWeightGoalRequest']>;
