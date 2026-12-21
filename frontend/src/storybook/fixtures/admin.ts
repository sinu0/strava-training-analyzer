import type { AiStatus, AiValidation } from '@/features/settings/admin/AiStatusSection';
import type { StravaConfig } from '@/features/settings/admin/StravaConfigSection';
import type { WeatherJobStatus, WeatherLocation } from '@/features/settings/admin/WeatherJobSection';
import type { Equipment } from '@/hooks/useEquipment';
import type { SyncStatus } from '@/types/admin';

/** Demo data for the Settings → admin sections (sync, AI, Strava, weather, equipment). */
export const syncStatus: SyncStatus = {
  status: 'completed',
  lastSyncAt: '2026-11-11T06:30:00Z',
  imported: 3,
  skipped: 412,
  failed: 0,
  rateLimitResetsAt: null,
};

export const syncStatusRateLimited: SyncStatus = {
  ...syncStatus,
  status: 'rate_limited',
  imported: 120,
  rateLimitResetsAt: '2026-11-11T07:00:00Z',
};

export const aiStatus: AiStatus = {
  enabled: true,
  batchEnabled: true,
  batchCron: '0 0 3 * * *',
  activeProvider: 'ollama',
  modelAvailable: true,
  providerStatus: 'AVAILABLE',
  knowledgeStatus: 'AVAILABLE',
  knowledgeDocuments: 42,
  knowledgeCorpusVersion: '3f9a1c7be2',
  noteQueueStatus: 'READY',
  noteQueueSuspendedUntil: null,
};

export const aiStatusUnavailable: AiStatus = {
  enabled: true,
  batchEnabled: false,
  activeProvider: null,
  modelAvailable: false,
  providerStatus: 'UNAVAILABLE',
  knowledgeStatus: 'EMPTY',
  noteQueueStatus: 'PAUSED_PROVIDER_UNAVAILABLE',
};

export const aiValidation: AiValidation = {
  status: 'AVAILABLE',
  validSamples: 58,
  minimumSamples: 20,
  meanAccuracy: 0.81,
};

export const stravaConfig: StravaConfig = {
  clientId: '123456',
  clientIdSource: 'db',
  hasClientSecret: true,
  clientSecretSource: 'db',
  hasWebhookToken: false,
  webhookTokenSource: 'env',
  redirectUri: 'https://strava.example.com/api/auth/strava/callback',
  redirectUriSource: 'db',
};

export const weatherJobStatus: WeatherJobStatus = {
  status: 'success',
  lastRunAt: '2026-11-11T05:00:00Z',
  locationsProcessed: 3,
  locationsFailed: 0,
  errorMessage: null,
};

export const weatherLocations: WeatherLocation[] = [
  { id: 'loc-1', name: 'Kraków', active: true },
  { id: 'loc-2', name: 'Zakopane', active: true },
  { id: 'loc-3', name: 'Tarnów', active: false },
];

export const equipment: Equipment[] = [
  {
    id: 'eq-1', name: 'Canyon Endurace', type: 'BIKE', brand: 'Canyon', model: 'Endurace CF 7',
    totalKm: 8420, usagePercent: 0, status: 'ACTIVE',
    createdAt: '2024-03-01T10:00:00Z', updatedAt: '2026-11-10T18:00:00Z',
  },
  {
    id: 'eq-2', name: 'Łańcuch KMC X11', type: 'CHAIN', brand: 'KMC', model: 'X11',
    replacementIntervalKm: 3000, totalKm: 2650, usagePercent: 88, status: 'ACTIVE',
    createdAt: '2026-05-12T10:00:00Z', updatedAt: '2026-11-10T18:00:00Z',
  },
  {
    id: 'eq-3', name: 'GP5000 tył', type: 'TIRE', brand: 'Continental', model: 'GP5000 28 mm',
    replacementIntervalKm: 5000, totalKm: 1900, usagePercent: 38, status: 'ACTIVE',
    createdAt: '2026-07-01T10:00:00Z', updatedAt: '2026-11-10T18:00:00Z',
  },
];
