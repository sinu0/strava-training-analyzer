import { fn } from 'storybook/test';

import type { SessionMetrics } from '@/features/workout/devices/liveMetrics';
import type { SessionSnapshot } from '@/features/workout/devices/trainerSession';
import type { DeviceStatus } from '@/features/workout/devices/types';
import type { TrainerSessionApi } from '@/features/workout/devices/useTrainerSession';
import type { TrainingPlan, WorkoutDeliveryCapability, WorkoutExecution, WorkoutStep } from '@/types/training';

/** Demo data for the workout player and scheduled workout (features/workout). FTP 280 W. */
export const workoutSteps: WorkoutStep[] = [
  { type: 'warmup', name: 'Rozgrzewka', durationType: 'TIME', durationSec: 600, powerPctFtpLow: 50, powerPctFtpHigh: 70, cadenceRpmLow: 85, cadenceRpmHigh: 95 },
  { type: 'steady', name: 'Próg 1', durationType: 'TIME', durationSec: 600, powerPctFtpLow: 95, powerPctFtpHigh: 100, cadenceRpmLow: 88, cadenceRpmHigh: 95, instructions: 'Równo, bez szarpania. Oddech pod kontrolą.' },
  { type: 'recovery', name: 'Przerwa', durationType: 'TIME', durationSec: 300, powerPctFtpLow: 50, powerPctFtpHigh: 55 },
  { type: 'steady', name: 'Próg 2', durationType: 'TIME', durationSec: 600, powerPctFtpLow: 95, powerPctFtpHigh: 100, cadenceRpmLow: 88, cadenceRpmHigh: 95 },
  { type: 'cooldown', name: 'Schłodzenie', durationType: 'TIME', durationSec: 600, powerPctFtpLow: 45, powerPctFtpHigh: 60 },
  { type: 'freeRide', name: 'Swobodnie', durationType: 'LAP_BUTTON' },
];

export const workoutExecution: WorkoutExecution = {
  id: 'execution-1', scheduledWorkoutId: 'plan-1', workoutTemplateRevision: 3, workoutNameSnapshot: 'Próg 2 × 10 min',
  stepsSnapshot: workoutSteps,
  ftpWatts: 280, lthrBpm: 168, maxHrBpm: 188, restingHrBpm: 48,
  startedAt: '2026-11-11T17:30:00Z', finishedAt: null,
  status: 'RUNNING', currentStepIndex: 1, workoutElapsedMs: 852_000, stepElapsedMs: 252_000,
  runningSince: '2026-11-11T17:44:12Z',
  intensityAdjustmentPct: 0, skippedStepIndexes: [], repeatedStepIndexes: [],
  rpe: null, feeling: null, notes: null, activityId: null, activityMatchStatus: 'PENDING',
  complianceStatus: 'UNKNOWN', complianceScore: null, complianceAlgorithmVersion: 'v1',
  deliveryMethod: 'ON_DEVICE', stateVersion: 14, updatedAt: '2026-11-11T17:44:12Z',
};

export const pausedExecution: WorkoutExecution = { ...workoutExecution, status: 'PAUSED', runningSince: null, intensityAdjustmentPct: -5 };

export const completedExecution: WorkoutExecution = {
  ...workoutExecution, status: 'COMPLETED', currentStepIndex: 5, workoutElapsedMs: 2_710_000, stepElapsedMs: 10_000,
  finishedAt: '2026-11-11T18:15:10Z', runningSince: null, complianceStatus: 'COMPLETE', complianceScore: 94,
};

export const sessionMetrics: SessionMetrics = {
  durationSec: 852, avgPower: 214, maxPower: 301, avgHeartRate: 139, maxHeartRate: 162, avgCadence: 89,
  kilojoules: 182.3, distanceKm: 7.4, normalizedPower: 231, intensityFactor: 0.83, tss: 16.2,
};

export const finishedRideMetrics: SessionMetrics = {
  durationSec: 2710, avgPower: 205, maxPower: 312, avgHeartRate: 142, maxHeartRate: 167, avgCadence: 90,
  kilojoules: 555.6, distanceKm: 24.1, normalizedPower: 228, intensityFactor: 0.81, tss: 49.8,
};

const FULL_TRAINER: DeviceStatus = {
  kind: 'trainer', state: 'CONNECTED', name: 'Wahoo KICKR CORE', batteryPct: null, error: null, targetWatts: 273,
  capabilities: { power: true, cadence: true, heartRate: false, speed: true, erg: true, resistance: true, simulation: true, spinDown: true },
};

const HR_STRAP: DeviceStatus = {
  kind: 'heartRate', state: 'CONNECTED', name: 'HRM-Pro', batteryPct: 82, error: null, targetWatts: null,
  capabilities: { power: false, cadence: false, heartRate: true, speed: false, erg: false, resistance: false, simulation: true, spinDown: false },
};

export const connectedDevices = { trainer: FULL_TRAINER, heartRate: HR_STRAP };

export const sessionSnapshot: SessionSnapshot = {
  live: { powerWatts: 271, cadenceRpm: 91, heartRateBpm: 156, speedKph: 34.2 },
  power: { trainer: 271, powerMeter: null },
  metrics: {
    session: sessionMetrics,
    step: { durationSec: 252, avgPower: 268, maxPower: 289, avgHeartRate: 151, maxHeartRate: 158, avgCadence: 91 },
  },
  target: { watts: 273, lowWatts: 266, highWatts: 280 },
  ergCorrectionWatts: 0, compliance: 'in',
  mode: 'erg',
  resistancePct: 30,
  hr: { targetBpm: 130, watts: null, outOfReach: null },
  route: null,
  devices: connectedDevices,
  controlError: null,
};

/** Simulated rider below target in resistance mode (no ERG): drives the "increase power" cue. */
export const belowTargetSnapshot: SessionSnapshot = {
  ...sessionSnapshot,
  live: { ...sessionSnapshot.live, powerWatts: 238, cadenceRpm: 78 },
  compliance: 'below',
  mode: 'resistance',
  resistancePct: 45,
};

export const noDevicesSnapshot: SessionSnapshot = {
  ...sessionSnapshot,
  live: { powerWatts: null, cadenceRpm: null, heartRateBpm: null, speedKph: null },
  power: { trainer: null, powerMeter: null },
  metrics: {
    session: { ...sessionMetrics, durationSec: 0, avgPower: null, maxPower: null, avgHeartRate: null, maxHeartRate: null, avgCadence: null, kilojoules: 0, distanceKm: 0, normalizedPower: null, intensityFactor: null, tss: null },
    step: { durationSec: 0, avgPower: null, maxPower: null, avgHeartRate: null, maxHeartRate: null, avgCadence: null },
  },
  compliance: 'unknown',
  mode: 'free',
  devices: {},
};

/** Fake trainer session (no Bluetooth): the snapshot is static, every action is a spy. */
export function fakeSessionApi(snapshot: SessionSnapshot = sessionSnapshot, extra: Partial<TrainerSessionApi> = {}): TrainerSessionApi {
  return {
    snapshot,
    sourceKind: 'bluetooth',
    bluetoothAvailable: true,
    connecting: {},
    connectError: null,
    connect: fn(async () => undefined),
    disconnect: fn(async () => undefined),
    setMode: fn(),
    setResistance: fn(),
    setRoute: fn(),
    setRouteDifficulty: fn(),
    restartRoute: fn(),
    routeState: fn(() => null),
    startSpinDown: fn(async () => undefined),
    metricsState: fn(() => ({ session: { durationSec: 0, power: { sum: 0, count: 0, max: 0 }, heart: { sum: 0, count: 0, max: 0 }, cadence: { sum: 0, count: 0 } }, joules: 0, distanceKm: 0, rolling: [], fourthPowerSum: 0, fourthPowerCount: 0 })),
    ...extra,
  };
}

/** Power trace (% FTP) for the first 852 s of the ride, one point every 6 s. */
export const actualPower = Array.from({ length: 143 }, (_, index) => {
  const sec = index * 6;
  const planned = sec < 600 ? 50 + (sec / 600) * 20 : 97;
  return { sec, pct: Math.round(planned + Math.sin(index / 3) * 4) };
});

export const scheduledWorkout: TrainingPlan = {
  id: 'plan-1', date: '2026-11-11', plannedType: 'THRESHOLD', plannedTss: 52, plannedDurationMin: 45,
  plannedDescription: 'Dwa interwały progowe po 10 minut z 5-minutową przerwą.',
  actualActivityId: null, compliancePct: null,
  workoutTemplateId: 'template-1', workoutTemplateRevisionId: 'revision-3', workoutTemplateRevision: 3,
  workoutTemplateName: 'Próg 2 × 10 min', workoutStepsSnapshot: workoutSteps,
  ftpWatts: 280, lthrBpm: 168, maxHrBpm: 188, restingHrBpm: 48,
  deliveryMethod: 'ON_DEVICE', deliveryStatus: null, activityMatchStatus: null,
  targetPowerLowW: 266, targetPowerHighW: 280, sessionRole: null, status: 'PLANNED', notes: null,
};

export const deliveryCapabilities: WorkoutDeliveryCapability[] = [
  { method: 'DOWNLOAD_FIT', status: 'AVAILABLE', reason: null },
  { method: 'DOWNLOAD_ZWO', status: 'AVAILABLE', reason: null },
  { method: 'ON_DEVICE', status: 'AVAILABLE', reason: null },
  { method: 'GARMIN', status: 'UNAVAILABLE', reason: 'Garmin Training API wymaga klucza partnerskiego.' },
];
