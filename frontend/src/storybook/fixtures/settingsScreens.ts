
import type { Equipment } from '@/hooks/useEquipment';
import { completedImportJob, latestJobKey } from '@/storybook/fixtures/data';
import { sensorQueries } from '@/storybook/fixtures/sensors';
import type { AutoSyncConfig, StravaConfig, SyncStatus, WeatherJobStatus } from '@/types/admin';
import type { WeatherLocation } from '@/types/analytics';
import type { AthleteProfile } from '@/types/profile';
import { DEFAULT_UI_PREFERENCES } from '@/utils/uiPreferences';

import { aiProvider } from './settings';

/** Demo data for Settings tabs (`features/settings/tabs/*`, sections in `features/settings/{admin,preferences}`). */
export const athleteProfile: AthleteProfile = {
  id: 'athlete-1',
  name: 'Mariusz Kowalski',
  email: null,
  ftpWatts: 268,
  lthrBpm: 168,
  maxHrBpm: 188,
  restingHrBpm: 48,
  weightKg: 76.4,
  dateOfBirth: '1986-04-12',
  heightCm: 178, sex: 'MALE',
  stravaConnected: true,
  stravaAthleteId: 12_345_678,
  currentZones: [],
  createdAt: '2024-02-01T10:00:00Z',
  updatedAt: '2026-11-02T19:21:00Z',
};

export const stravaConfig: StravaConfig = {
  clientId: '123456',
  clientIdSource: 'ENV',
  hasClientSecret: true,
  clientSecretSource: 'DATABASE',
  hasWebhookToken: false,
  webhookTokenSource: 'NONE',
  redirectUri: 'http://localhost:8080/api/auth/strava/callback',
  redirectUriSource: 'env',
};

export const syncStatus: SyncStatus = {
  status: 'completed',
  lastSyncAt: '2026-11-11T06:01:47Z',
  imported: 3,
  skipped: 1281,
  failed: 0,
  rateLimitResetsAt: null,
};

export const autoSyncConfig: AutoSyncConfig = { intervalMinutes: 60 };

export const weatherJobStatus: WeatherJobStatus = {
  status: 'COMPLETED', lastRunAt: '2026-11-11T05:00:00Z', locationsProcessed: 3, locationsFailed: 0, errorMessage: null,
};

export const weatherLocations: WeatherLocation[] = [
  { id: 'loc-1', name: 'Warszawa', latitude: 52.2297, longitude: 21.0122, active: true },
  { id: 'loc-2', name: 'Kampinos', latitude: 52.3311, longitude: 20.6542, active: true },
  { id: 'loc-3', name: 'Zakopane', latitude: 49.2992, longitude: 19.9496, active: false },
];

export const equipment: Equipment[] = [
  {
    id: 'eq-1', name: 'Canyon Ultimate', type: 'BIKE', brand: 'Canyon', model: 'Ultimate CF SLX', purchaseDate: '2023-03-15',
    totalKm: 18_420, usagePercent: 0, status: 'ACTIVE', createdAt: '2023-03-15T10:00:00Z', updatedAt: '2026-11-10T18:00:00Z',
  },
  {
    id: 'eq-2', name: 'Łańcuch KMC X11', type: 'CHAIN', brand: 'KMC', replacementIntervalKm: 4000, totalKm: 3480, usagePercent: 87,
    status: 'ACTIVE', createdAt: '2026-05-01T10:00:00Z', updatedAt: '2026-11-10T18:00:00Z',
  },
  {
    id: 'eq-3', name: 'GP5000 tył', type: 'TIRE', brand: 'Continental', replacementIntervalKm: 5000, totalKm: 5320, usagePercent: 106,
    status: 'ACTIVE', notes: 'Nacięcie na boku opony', createdAt: '2026-02-20T10:00:00Z', updatedAt: '2026-11-10T18:00:00Z',
  },
];

/** Query seeds for every Settings tab (keys from settings/useSync, useStravaConfig, profile/useProfile, useAiProvider, useEquipment, useUiPreferences). */
export const settingsQueries = (): Array<[readonly unknown[], unknown]> => [
  [['v2', 'ui-preferences'], DEFAULT_UI_PREFERENCES],
  [['profile'], athleteProfile],
  [['stravaConfig'], stravaConfig],
  [['syncStatus'], syncStatus],
  [['autoSyncConfig'], autoSyncConfig],
  [latestJobKey, completedImportJob],
  [['weatherJobStatus'], weatherJobStatus],
  [['weatherLocations'], weatherLocations],
  [['v2', 'ai-provider'], aiProvider],
  [['equipment'], equipment],
  ...sensorQueries(),
];
