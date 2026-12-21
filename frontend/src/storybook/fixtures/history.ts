import type { ActivityFeedback } from '@/features/feedback/types';
import { feedbackQueryKeys } from '@/features/feedback/useFeedback';
import type { ActivityStreams, ActivityV2Detail, HistoryPageResponse } from '@/features/history/types';
import type { HistoryFilters } from '@/features/history/useHistory';
import type { ActivitySensorQuality } from '@/features/sensors/types';
import { sensorQueryKeys } from '@/features/sensors/useSensors';
import type { ActivityLap, ActivitySummary } from '@/types/activity';

/** Demo data for History and the activity detail (features/history). Stories render on 2026-11-11. */

/** A ~45 km loop south of Kraków, encoded as a Google polyline. */
export const DEMO_POLYLINE = '_jppH_puxBavAtFknAzUq`Apd@{n@fr@o\\t~@iLpiAu@rrAlCryAfDj~AdAv`BeAv`BgDj~AmCryAt@rrAhLpiAn\\t~@zn@fr@p`Apd@jnAzU`vAtF`vAuFjnA{Up`Aqd@zn@gr@n\\u~@hLqiAt@srAmCsyAgDk~AeAw`BdAw`BfDk~AlCsyAu@srAiLqiAo\\u~@{n@gr@q`Aqd@knA{UavAuF';

export const DEMO_ACTIVITY_ID = 'demo-ride-1';

const RIDES: Array<[string, string, number, number, number, number | null, number | null, string]> = [
  // name, startedAt, moving min, km, elevation, HR, power, benefit
  ['Tempo loop Skawina', '2026-11-10T15:20:00Z', 112, 52.4, 610, 148, 228, 'TEMPO'],
  ['Recovery spin', '2026-11-09T09:05:00Z', 55, 22.1, 140, 118, 142, 'RECOVERY'],
  ['Zwift — 4×8 min sweet spot', '2026-11-08T17:30:00Z', 70, 38.0, 320, 152, 241, 'THRESHOLD'],
  ['Long ride Ojców', '2026-11-06T08:40:00Z', 228, 104.6, 1480, 139, 196, 'BASE'],
  ['VO2 hill repeats', '2026-11-04T15:10:00Z', 84, 31.8, 720, 156, 236, 'VO2MAX'],
  ['Commute', '2026-11-03T07:15:00Z', 32, 11.4, 60, 121, null, 'RECOVERY'],
  ['Endurance Niepołomice', '2026-11-01T09:00:00Z', 165, 78.2, 520, 136, 189, 'BASE'],
  ['Gravel Puszcza', '2026-10-30T13:30:00Z', 140, 54.9, 690, 141, 201, 'TEMPO'],
];

export const historyItems: ActivitySummary[] = RIDES.map(([name, startedAt, minutes, km, elevation, hr, power, benefit], index) => ({
  id: index === 0 ? DEMO_ACTIVITY_ID : `demo-ride-${index + 1}`,
  externalId: String(16_420_000_000 + index),
  sportType: name.startsWith('Zwift') ? 'VirtualRide' : name.startsWith('Gravel') ? 'GravelRide' : 'Ride',
  name,
  startedAt,
  movingTimeSec: minutes * 60,
  distanceM: km * 1000,
  elevationGainM: elevation,
  avgHeartrate: hr,
  avgPowerW: power,
  avgSpeedMs: (km * 1000) / (minutes * 60),
  calories: power == null ? null : Math.round(power * minutes * 60 / 1000 * 1.05),
  summaryPolyline: name.startsWith('Zwift') ? null : DEMO_POLYLINE,
  primaryBenefit: benefit,
  trainingScore: Math.round(minutes * 0.75),
  segmentCount: index % 3 === 0 ? 6 : 2,
  newRecordCount: index === 0 ? 2 : 0,
}));

export const historyPage: HistoryPageResponse = { items: historyItems, total: 186, page: 0, size: 20, totalPages: 10 };
export const emptyHistoryPage: HistoryPageResponse = { items: [], total: 0, page: 0, size: 20, totalPages: 0 };

/** Filters HistoryPage sends with no search params (list view / calendar view). */
export const historyFilters = (view: 'list' | 'calendar' = 'list'): HistoryFilters => ({
  page: 0, size: view === 'calendar' ? 100 : 20, sportType: undefined, query: undefined, from: undefined, to: undefined,
});

export const activityDetail: ActivityV2Detail = {
  id: DEMO_ACTIVITY_ID,
  externalId: '16420000000',
  source: 'STRAVA',
  sportType: 'Ride',
  name: 'Tempo loop Skawina',
  description: '3×15 min tempa wzdłuż Wisły, pod wiatr w drodze powrotnej. Nogi dobre.',
  startedAt: '2026-11-10T15:20:00Z',
  elapsedTimeSec: 7_210,
  movingTimeSec: 6_720,
  distanceM: 52_400,
  elevationGainM: 610,
  elevationLossM: 605,
  avgSpeedMs: 7.8,
  maxSpeedMs: 17.2,
  avgHeartrate: 148,
  maxHeartrate: 176,
  deviceWatts: true,
  avgPowerW: 228,
  maxPowerW: 742,
  avgCadence: 88,
  maxCadence: 121,
  calories: 1_530,
  avgTempC: 8,
  summaryPolyline: DEMO_POLYLINE,
  metrics: [
    { name: 'training_stress_score', numericValue: 118 },
    { name: 'normalized_power', numericValue: 246 },
    { name: 'intensity_factor', numericValue: 0.84 },
    { name: 'variability_index', numericValue: 1.08 },
    { name: 'efficiency_factor', numericValue: 1.66 },
    { name: 'aerobic_decoupling', numericValue: 3.9 },
    { name: 'hr_training_stress_score', numericValue: 109 },
    { name: 'trimp', numericValue: 164 },
  ],
  trainingEffect: null,
};

// 1000 points over 112 minutes: three tempo blocks, rolling terrain.
const N = 1000;
const time = Array.from({ length: N }, (_, i) => Math.round(i * 6.72));
const TEMPO_BLOCKS: Array<[number, number]> = [[150, 284], [380, 514], [610, 744]];
const inTempo = (i: number) => TEMPO_BLOCKS.some(([a, b]) => i >= a && i < b);
export const activityStreams: ActivityStreams = {
  series: ['power', 'heartrate', 'cadence', 'altitude', 'distance', 'velocity'],
  originalPoints: 6_720,
  returnedPoints: N,
  resolution: '1000',
  time,
  power: time.map((_, i) => Math.round((inTempo(i) ? 262 : 195) + Math.sin(i / 7) * 22)),
  heartrate: time.map((_, i) => Math.round((inTempo(i) ? 158 : 138) + Math.sin(i / 40) * 4 + i / 200)),
  cadence: time.map((_, i) => Math.round(86 + Math.sin(i / 11) * 5)),
  altitude: time.map((_, i) => Math.round(220 + Math.sin(i / 60) * 45 + Math.sin(i / 13) * 8)),
  distance: time.map((_, i) => Math.round(i * 52.4)),
  velocity: time.map((_, i) => Number((7.8 + Math.sin(i / 25) * 1.6).toFixed(2))),
};

export const activityLaps: ActivityLap[] = [
  [0, 150, 'Warm-up', 1_000, 182, 131, 'ENDURANCE'],
  [150, 284, 'Tempo 1', 900, 265, 157, 'TEMPO'],
  [284, 380, 'Recovery', 650, 175, 141, 'RECOVERY'],
  [380, 514, 'Tempo 2', 900, 268, 160, 'TEMPO'],
  [514, 610, 'Recovery', 650, 172, 143, 'RECOVERY'],
  [610, 744, 'Tempo 3', 900, 259, 162, 'TEMPO'],
  [744, 1000, 'Cool-down', 1_720, 168, 136, 'ENDURANCE'],
].map(([startIndex, endIndex, name, seconds, power, hr, intensityClass], index) => ({
  lapIndex: index + 1,
  name: name as string,
  startIndex: startIndex as number,
  endIndex: endIndex as number,
  distanceM: Math.round((seconds as number) * 7.8),
  elapsedTimeSec: seconds as number,
  movingTimeSec: seconds as number,
  avgSpeedMs: 7.8,
  maxSpeedMs: 13.1,
  avgHeartrate: hr as number,
  maxHeartrate: (hr as number) + 9,
  avgPowerW: power as number,
  maxPowerW: (power as number) + 160,
  avgCadence: 88,
  totalElevationGain: 70,
  normalizedPowerW: (power as number) + 8,
  variabilityIndex: 1.03,
  powerDropPct: index === 5 ? 3.4 : 0.8,
  intensityClass: intensityClass as string,
}));

export const activityFeedback: ActivityFeedback = {
  activityId: DEMO_ACTIVITY_ID, rpe: 6, legs: 3, sessionLoad: 672, source: 'MANUAL',
  note: 'Równo, ostatni blok ciężki pod wiatr.', updatedAt: '2026-11-10T19:02:00Z',
};

export const activitySensorQuality: ActivitySensorQuality = {
  activityId: DEMO_ACTIVITY_ID,
  power: { trust: 'TRUSTED', streamVerdict: 'OK', flaggedShare: 0.004 },
  heartRate: { trust: 'TRUSTED', streamVerdict: 'OK', flaggedShare: 0.01 },
  calibration: { activityId: DEMO_ACTIVITY_ID, date: '2026-11-10', ratio: 1.02, systemMassKg: 84, verdict: 'OK', windows: 3 },
};

/** Activity-scoped seeds owned by feedback and sensors (keys from their hooks). */
export const activityExtrasQueries = (activityId = DEMO_ACTIVITY_ID): Array<[readonly unknown[], unknown]> => [
  [feedbackQueryKeys.activity(activityId), activityFeedback],
  [sensorQueryKeys.activity(activityId), activitySensorQuality],
];
