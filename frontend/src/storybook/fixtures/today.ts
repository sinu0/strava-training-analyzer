import type { TodayResponse } from '@/features/today/types';
import type { ReadinessData } from '@/types/analytics';
import { DEFAULT_UI_PREFERENCES } from '@/utils/uiPreferences';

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
    description: 'Form is positive after yesterday’s tempo. Keep the intervals at 88–92 % FTP and spin easy between them.',
  },
  evidence: [
    { code: 'FORM_POSITIVE', message: 'Form +6.2 after two lighter days.', source: 'TRAINING_LOAD', asOf: '2026-11-11' },
    { code: 'SLEEP_OK', message: 'Morning check-in: slept well, fresh legs.', source: 'READINESS', asOf: '2026-11-11' },
  ],
  confidence: { level: 'HIGH', reasons: [] },
  lastActivity: {
    id: DEMO_ACTIVITY_ID,
    sportType: 'Ride',
    name: 'Tempo loop Skawina',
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
    plannedDescription: '3×12 min at 90 % FTP, 5 min recoveries',
  },
  sync: { status: 'IDLE', lastSyncAt: '2026-11-11T06:30:00Z', imported: 1, skipped: 0 },
};

/** New user: nothing imported yet, no load history, no plan. */
export const emptyToday: TodayResponse = {
  asOf: '2026-11-11',
  dataStatus: 'UNKNOWN',
  recommendation: { decision: 'NEEDS_INPUT' },
  evidence: [],
  confidence: { level: 'LOW', reasons: ['No activities imported yet.', 'Connect Strava in Settings to start.'] },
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

/** Seeds for TodayPage: today summary, dashboard layout and the morning check-in. */
export const todayQueries = (data: TodayResponse = today): Array<[readonly unknown[], unknown]> => [
  [['v2', 'today'], data],
  [['v2', 'ui-preferences'], DEFAULT_UI_PREFERENCES],
  [['readiness'], readiness],
];
