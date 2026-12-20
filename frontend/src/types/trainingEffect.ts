import type { ApiShape, Schemas } from '@/types/schema';

export type ActivityTrainingEffect = ApiShape<Schemas['ActivityTrainingEffectDto'], {
  trainingScore: number | null;
  aerobicTe: number | null;
  anaerobicTe: number | null;
  aerobicLabel: string | null;
  anaerobicLabel: string | null;
  primaryBenefit: string | null;
  secondaryBenefit: string | null;
  recoveryTimeHours: number | null;
  qualityScore: number | null;
  details: Record<string, unknown> | null;
}>;
