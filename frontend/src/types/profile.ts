import type { ApiShape, Schemas } from '@/types/schema';
export type AthleteZone = ApiShape<Schemas['TrainingZoneDto'], {
  zoneName: string | null;
  maxValue: number | null;
  color: string | null;
  validTo: string | null;
}>;

export type AthleteProfile = ApiShape<Schemas['AthleteProfileDto'], {
  email: string | null;
  ftpWatts: number | null;
  lthrBpm: number | null;
  maxHrBpm: number | null;
  restingHrBpm: number | null;
  weightKg: number | null;
  dateOfBirth: string | null;
  heightCm: number | null;
  sex: string | null;
  stravaAthleteId: number | null;
  currentZones: AthleteZone[];
}>;
