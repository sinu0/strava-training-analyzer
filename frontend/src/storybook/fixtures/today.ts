import type { TodayResponse } from '@/features/today/types';
import type { ReadinessData, WeeklySummary } from '@/types/analytics';
import { DEFAULT_UI_PREFERENCES } from '@/utils/uiPreferences';

import { aiTodayText } from './aiTexts';
import { DEMO_ACTIVITY_ID, DEMO_POLYLINE } from './history';

/** Demo data for the Today screen (features/today). Stories render on 2026-11-11. */
export const today: TodayResponse = {
  asOf: '2026-11-11',
  dataStatus: 'AVAILABLE',
  recommendation: {
    decision: 'TRAIN',
    sessionType: 'Sweet spot 3×12 min',
    durationMinutes: 75,
    targetTss: 82,
    description: 'Forma dodatnia po wczorajszym tempie. Interwały na 88–92% FTP, między nimi spokojne kręcenie.',
  },
  evidence: [
    { code: 'FORM_POSITIVE', message: 'Forma +6,2 po dwóch lżejszych dniach.', source: 'TRAINING_LOAD', asOf: '2026-11-11' },
    { code: 'SLEEP_OK', message: 'Check-in: dobry sen, świeże nogi.', source: 'READINESS', asOf: '2026-11-11' },
  ],
  confidence: { level: 'HIGH', reasons: [] },
  lastActivity: {
    id: DEMO_ACTIVITY_ID,
    sportType: 'Ride',
    name: 'Pętla tempowa Skawina',
    startedAt: '2026-11-10T15:20:00Z',
    movingTimeSec: 6_720,
    distanceM: 52_400,
    elevationGainM: 610,
    avgHeartrate: 148,
    avgPowerW: 228,
    trainingScore: 118,
    primaryBenefit: 'TEMPO',
    summaryPolyline: DEMO_POLYLINE,
  },
  load: { ctl42: 64.3, atl7: 58.1, form: 6.2, asOf: '2026-11-11' },
  nextTraining: {
    id: 'scheduled-workout-1',
    date: '2026-11-12',
    plannedType: 'Sweet spot 3×12',
    plannedTss: 82,
    plannedDurationMin: 75,
    plannedDescription: '3×12 min na 90% FTP, 5 min przerwy',
  },
  sync: { status: 'IDLE', lastSyncAt: '2026-11-11T06:30:00Z', imported: 1, skipped: 0 },
};

/** New user: nothing imported yet, no load history, no plan. */
export const emptyToday: TodayResponse = {
  asOf: '2026-11-11',
  dataStatus: 'UNKNOWN',
  recommendation: { decision: 'NEEDS_INPUT' },
  evidence: [],
  confidence: { level: 'LOW', reasons: ['Brak zaimportowanych aktywności.', 'Połącz Stravę w Ustawieniach, aby zacząć.'] },
  lastActivity: null,
  load: null,
  nextTraining: null,
  sync: { status: 'NEVER', imported: 0, skipped: 0 },
};

export const readiness: ReadinessData = {
  availability: 'AVAILABLE',
  score: 78,
  level: 'GOOD',
  tsb: 6.2,
  ctl: 64.3,
  atl: 58.1,
};

/** Eight weeks of load, newest first as the API returns them (`GET /analytics/weekly?weeks=8`). */
export const weeklyLoad: WeeklySummary[] = [412, 365, 388, 301, 344, 296, 270, 248].map((tss, index) => ({
  weekStart: new Date(Date.UTC(2026, 10, 9 - index * 7)).toISOString().slice(0, 10),
  activityCount: 4,
  totalDistanceM: tss * 420,
  totalTimeSec: tss * 50,
  totalElevationM: tss * 3,
  totalTss: tss,
}));

/** Seeds for TodayPage: today summary, dashboard layout, the morning check-in and the weekly load band. */
export const todayQueries = (data: TodayResponse = today): Array<[readonly unknown[], unknown]> => [
  [['v2', 'today'], data],
  [['v2', 'ai-texts', 'today'], aiTodayText],
  [['v2', 'ui-preferences'], DEFAULT_UI_PREFERENCES],
  [['readiness'], readiness],
  [['weeklySummaries', 8], weeklyLoad],
];
