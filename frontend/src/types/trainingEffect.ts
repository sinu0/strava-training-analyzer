
export interface ActivityTrainingEffect {
  id: string;
  activityId: string;
  trainingScore: number | null;
  aerobicTe: number | null;
  anaerobicTe: number | null;
  aerobicLabel: string | null;
  anaerobicLabel: string | null;
  primaryBenefit: string | null;
  secondaryBenefit: string | null;
  recoveryTimeHours: number | null;
  qualityScore: number | null;
  calculatedAt: string;
  dataQuality: string;
  details: Record<string, unknown> | null;
}
