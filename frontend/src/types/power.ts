import type { ApiShape, Schemas } from '@/types/schema';
export type WeeklyMmp = ApiShape<Schemas['WeeklyMmpDto'], {
  bestEfforts: Record<string, number>;
}>;
