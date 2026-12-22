import type { ApiShape, Schemas } from '@/types/schema';
export type SyncStatus = ApiShape<Schemas['SyncStatus'], {
  lastSyncAt?: string | null;
  rateLimitResetsAt?: string | null;
}>;

export type NewActivitiesCheck = ApiShape<Schemas['NewActivitiesCheck'], {
  lastSyncedAt: string | null;
  checkedAt?: string | null;
  failure?: 'RATE_LIMITED' | 'UNAVAILABLE' | null;
}>;

export type AutoSyncConfig = ApiShape<Schemas['AutoSyncConfig']>;

export type StravaConfig = ApiShape<Schemas['StravaConfigDto']>;

export interface StravaConnectResponse {
  url: string;
}

export type WeatherJobStatus = ApiShape<Schemas['JobStatus'], {
  lastRunAt: string | null;
  errorMessage: string | null;
}>;
