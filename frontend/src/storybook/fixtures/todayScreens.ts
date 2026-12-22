import type { TodayResponse } from '@/features/today/types';
import type { ReadinessData } from '@/types/analytics';
import { DEFAULT_UI_PREFERENCES } from '@/utils/uiPreferences';

import { aiTodayText } from './aiTexts';
import { trainingState } from './fitness';
import { DEMO_ACTIVITY_ID, DEMO_POLYLINE } from './history';
import { weeklyLoad } from './today';
import { sweetSpotSteps, trainingPlan } from './training';

/** Today redesign stories (Polish text): a workout planned for today, and the user back after a break. */
const WORKOUT_ID = 'scheduled-workout-today';

export const todayWithWorkout: TodayResponse = {
  asOf: '2026-11-11',
  dataStatus: 'AVAILABLE',
  recommendation: {
    decision: 'TRAIN',
    sessionType: 'Sweet Spot 2×20',
    durationMinutes: 70,
    targetTss: 78,
    description: 'Dwa dłuższe powtórzenia na 88–93% FTP, spokojne kręcenie między nimi.',
  },
  evidence: [
    { code: 'FORM_POSITIVE', message: 'Forma +6,2 po dwóch lżejszych dniach.', source: 'TRAINING_LOAD', asOf: '2026-11-11' },
    { code: 'SLEEP_OK', message: 'Check-in: dobry sen, świeże nogi.', source: 'READINESS', asOf: '2026-11-11' },
  ],
  confidence: { level: 'HIGH', reasons: [] },
  lastActivity: {
    id: DEMO_ACTIVITY_ID,
    sportType: 'Ride',
    name: 'Poranna jazda',
    startedAt: '2026-11-10T07:20:00Z',
    movingTimeSec: 5_820,
    distanceM: 34_400,
    elevationGainM: 480,
    summaryPolyline: DEMO_POLYLINE,
  },
  load: { ctl42: 73.2, atl7: 82.4, form: -9.2, asOf: '2026-11-11' },
  nextTraining: {
    id: WORKOUT_ID,
    date: '2026-11-11',
    plannedType: 'Sweet Spot 2×20',
    plannedTss: 78,
    plannedDurationMin: 70,
    plannedDescription: '2×20 min na 88–93% FTP',
  },
  sync: { status: 'IDLE', lastSyncAt: '2026-11-11T06:30:00Z', imported: 1, skipped: 0 },
};

/** Last ride on 2026-09-06, nothing since: no load, no score, no plan. */
export const todayAfterBreak: TodayResponse = {
  asOf: '2026-11-11',
  dataStatus: 'PARTIAL',
  recommendation: { decision: 'NEEDS_INPUT', description: 'Brakuje informacji o dostępnym czasie, aby dobrać trening.' },
  evidence: [],
  confidence: { level: 'LOW', reasons: ['Brak aktywności z ostatnich 42 dni.'] },
  lastActivity: {
    id: DEMO_ACTIVITY_ID,
    sportType: 'Ride',
    name: 'Poranna jazda',
    startedAt: '2026-09-06T08:00:00Z',
    movingTimeSec: 5_820,
    distanceM: 34_400,
    elevationGainM: 480,
    summaryPolyline: DEMO_POLYLINE,
  },
  load: null,
  nextTraining: null,
  sync: { status: 'IDLE', lastSyncAt: '2026-11-11T06:30:00Z', imported: 0, skipped: 0 },
};

export const readinessGood: ReadinessData = { availability: 'AVAILABLE', score: 78, level: 'GOOD', tsb: -9.2, ctl: 73.2, atl: 82.4 };
export const readinessNoScore: ReadinessData = { availability: 'UNKNOWN', score: null, tsb: null, ctl: null, atl: null };

/** Every query TodayPage reads: today summary, layout, readiness, training state, the next workout's steps. */
export const todayScreenQueries = (
  data: TodayResponse,
  readiness: ReadinessData,
  state: typeof trainingState | null = trainingState,
): Array<[readonly unknown[], unknown]> => [
  [['v2', 'today'], data],
  [['v2', 'ai-texts', 'today'], aiTodayText],
  [['v2', 'ui-preferences'], DEFAULT_UI_PREFERENCES],
  [['readiness'], readiness],
  [['weeklySummaries', 8], state ? weeklyLoad : []],
  [['v2', 'fitness', 'state', 'latest'], state],
  [['scheduled-workout', WORKOUT_ID], trainingPlan({ id: WORKOUT_ID, date: '2026-11-11', workoutStepsSnapshot: sweetSpotSteps })],
];
