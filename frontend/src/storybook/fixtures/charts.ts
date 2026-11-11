import { AxiosError } from 'axios';

import apiClient from '@/api/client';
import type { SeasonWrappedData } from '@/hooks/useSeasonWrapped';
import type { ActivityHeatmapData } from '@/types/activity';
import type { PmcData, PowerCurve } from '@/types/analytics';

/**
 * Story `beforeEach` for states seeding cannot express: every API request of the story either
 * never answers (`pending`) or fails at once (`error`). Leave the key out of `queryData`.
 */
export function apiResponds(state: 'pending' | 'error') {
  return () => {
    const previous = apiClient.defaults.adapter;
    // the failure skips the global error toast: its fade-in trips axe colour contrast mid-animation
    apiClient.defaults.adapter = (config) =>
      state === 'pending'
        ? new Promise(() => {})
        : Promise.reject(new AxiosError('Network Error', 'ERR_NETWORK', Object.assign(config, { skipErrorNotification: true })));
    return () => {
      apiClient.defaults.adapter = previous;
    };
  };
}

/** 12 weeks of build: fitness climbs, a rest week on day 56–62, fresh at the end. */
export const demoPmc: PmcData[] = Array.from({ length: 84 }, (_, i) => {
  const date = new Date(Date.UTC(2026, 7, 19 + i)).toISOString().slice(0, 10);
  const rest = i >= 56 && i < 63;
  const ctl = Math.round((42 + i * 0.28 - (rest ? (i - 55) * 0.6 : 0)) * 10) / 10;
  const atl = Math.round((ctl + (rest ? -14 : 8 * Math.sin(i / 2.2) + 4)) * 10) / 10;
  return { date, ctl, atl, tsb: Math.round((ctl - atl) * 10) / 10, ctlDelta: 0.3, atlDelta: rest ? -2 : 1.1, tsbDelta: rest ? 2 : -0.8 };
});

/** First weeks of a fresh install: values not computed yet. */
export const demoPmcSparse: PmcData[] = demoPmc.slice(0, 14).map((point, i) =>
  i < 7 ? { ...point, ctl: null, atl: null, tsb: null, ctlDelta: null, atlDelta: null, tsbDelta: null } : point,
);

export const demoPowerCurve: PowerCurve = {
  efforts: { 1: 1012, 5: 948, 15: 702, 30: 561, 60: 418, 120: 352, 300: 301, 600: 276, 1200: 262, 1800: 249, 3600: 231 },
  source: 'measured',
  measuredActivities: 38,
  estimatedActivities: 0,
  unknownSourceActivities: 0,
};

/** Same rider one season earlier — the comparison series. */
export const demoPowerCurvePrevious: PowerCurve = {
  efforts: { 1: 980, 5: 921, 15: 671, 30: 532, 60: 395, 120: 331, 300: 284, 600: 259, 1200: 244, 1800: 232, 3600: 214 },
  source: 'measured',
  measuredActivities: 41,
};

export const demoHeatmap: ActivityHeatmapData = {
  segments: [],
  segmentCount: 18450,
  routeCount: 214,
  bounds: { south: 49.95, west: 19.75, north: 50.16, east: 20.22 },
  totalDistanceKm: 9312,
  maxCount: 87,
  status: 'ready',
};

export const demoSeasonWrapped: SeasonWrappedData = {
  year: 2026,
  totalKm: 7842,
  totalElevation: 68420,
  totalHours: 312,
  totalRides: 214,
  bestMonth: 'Lipiec',
  favoriteTime: 'Rano',
  favoriteDay: 'Sobota',
  longestStreak: 11,
  totalActiveDays: 176,
  averageKmPerRide: 36.6,
  distanceFun: 'Prawie jak z Krakowa do Pekinu',
  elevationFun: '7,7 × Mount Everest',
  longestRideKm: 214,
  longestRideName: 'Tatry dookoła',
  mostElevationM: 3120,
  mostElevationName: 'Przełęcze Beskidu Sądeckiego',
};
