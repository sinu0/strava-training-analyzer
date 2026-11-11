import type {
  Forecast, HrModelDay, HrModelHistory, RideCardiacCost, TrainingBlocks, TrainingState,
} from '@/features/fitness/types';

/** Demo data for the heart-rate model (features/fitness). Stories render on 2026-11-11. */
export const FITNESS_RANGE = { from: '2026-05-15', to: '2026-11-11' } as const;

function day(offset: number): string {
  const date = new Date(`${FITNESS_RANGE.from}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

// One reliable marker every 4 days: power at 80 % HRmax climbs from ~205 W to ~222 W over the season.
export const hrModelDays: HrModelDay[] = Array.from({ length: 45 }, (_, index) => ({
  date: day(index * 4),
  powerAt80HrMax: Math.round(205 + index * 0.4 + Math.sin(index / 2) * 3),
  powerAt90HrMax: Math.round(248 + index * 0.4),
  powerLt1: Math.round(182 + index * 0.3),
  powerLt2: Math.round(262 + index * 0.35),
  hrAt150: Math.round(128 - index * 0.1),
  hrAt200: Math.round(146 - index * 0.15 + Math.cos(index / 3) * 2),
  hrAt250: Math.round(163 - index * 0.12),
  tauSec: Math.round(34 - index * 0.08),
  r2: 0.92,
  rides: 2,
  reliable: true,
  trustWeight: index % 9 === 4 ? 0.6 : 1,
}));

export const hrModelHistory: HrModelHistory = {
  hrMax: 188,
  modelVersion: 'hr-rolling-v3',
  reference: { from: '2026-03-01', to: '2026-04-30', days: 61, powerAt80HrMax: 208, hrAt200: 147, tauSec: 35 },
  days: hrModelDays,
};

export const emptyHrModelHistory: HrModelHistory = { hrMax: 188, days: [] };

export const trainingState: TrainingState = {
  date: '2026-11-10',
  state: 'POSITIVE_ADAPTATION',
  rawState: 'POSITIVE_ADAPTATION',
  cardiacCostBpm: -3.4,
  rpeResidual: -0.6,
  formPct: 2.1,
  wellness: 0.4,
  reasons: ['cardiacCost', 'rpe'],
};

export const fatiguedTrainingState: TrainingState = {
  ...trainingState, state: 'OVERREACHING_SUSPECTED', rawState: 'OVERREACHING_SUSPECTED',
  cardiacCostBpm: 4.8, rpeResidual: 1.3, formPct: -4.2, wellness: -1.1,
};

export const forecast: Forecast = {
  target: 'cardiacCost',
  champion: 'busso',
  trusted: true,
  nextDate: '2026-11-12',
  nextValue: -1.8,
  sessions: 142,
  algorithms: [
    { name: 'busso', mae: 2.14, rows: 142 },
    { name: 'banister', mae: 2.31, rows: 142 },
    { name: 'lightgbm', mae: 2.48, rows: 142 },
    { name: 'gru', mae: 2.77, rows: 142 },
    { name: 'mean', mae: 2.95, rows: 142 },
    { name: 'persistence', mae: 3.42, rows: 142 },
  ],
};

export const untrustedForecast: Forecast = { ...forecast, trusted: false, champion: 'mean', nextValue: undefined };

export const trainingBlocks: TrainingBlocks = {
  blockDays: 42,
  minBlocks: 6,
  blocks: [
    { from: '2026-01-05', to: '2026-02-15', cyclingHoursPerWeek: 6.2, tssPerWeek: 340, strengthSessionsPerWeek: 2, meanIntensityFactor: 0.68, powerAt80Change: 1.5 },
    { from: '2026-02-16', to: '2026-03-29', cyclingHoursPerWeek: 7.4, tssPerWeek: 415, strengthSessionsPerWeek: 1.5, meanIntensityFactor: 0.71, powerAt80Change: 3.2 },
    { from: '2026-03-30', to: '2026-05-10', cyclingHoursPerWeek: 8.9, tssPerWeek: 505, strengthSessionsPerWeek: 1, meanIntensityFactor: 0.74, powerAt80Change: 4.1 },
    { from: '2026-05-11', to: '2026-06-21', cyclingHoursPerWeek: 9.6, tssPerWeek: 560, strengthSessionsPerWeek: 0.5, meanIntensityFactor: 0.77, powerAt80Change: 2.4 },
    { from: '2026-06-22', to: '2026-08-02', cyclingHoursPerWeek: 10.3, tssPerWeek: 610, strengthSessionsPerWeek: 0.5, meanIntensityFactor: 0.76, powerAt80Change: -0.8 },
    { from: '2026-08-03', to: '2026-09-13', cyclingHoursPerWeek: 8.1, tssPerWeek: 470, strengthSessionsPerWeek: 1, meanIntensityFactor: 0.73, powerAt80Change: 1.9 },
    { from: '2026-09-14', to: '2026-10-25', cyclingHoursPerWeek: 7.0, tssPerWeek: 395, strengthSessionsPerWeek: 2, meanIntensityFactor: 0.7 },
  ],
  associations: [
    { feature: 'cyclingHoursPerWeek', blocks: 6, rho: 0.42, ciLow: -0.31, ciHigh: 0.85 },
    { feature: 'tssPerWeek', blocks: 6, rho: 0.37, ciLow: -0.38, ciHigh: 0.83 },
    { feature: 'strengthSessionsPerWeek', blocks: 6, rho: -0.14, ciLow: -0.78, ciHigh: 0.62 },
    { feature: 'meanIntensityFactor', blocks: 6, rho: 0.21, ciLow: -0.55, ciHigh: 0.79 },
  ],
};

export const fewTrainingBlocks: TrainingBlocks = {
  ...trainingBlocks,
  blocks: trainingBlocks.blocks?.slice(-3),
  associations: trainingBlocks.associations?.map(association => ({ ...association, blocks: 2, rho: undefined, ciLow: undefined, ciHigh: undefined })),
};

export const rideCardiacCost: RideCardiacCost = {
  activityId: 'demo-ride-1',
  modelVersion: 'hr-rolling-v3',
  residualBpm: -3.6,
  durability: [
    { fromKj: 0, toKj: 500, minutes: 52, residualBpm: -4.1 },
    { fromKj: 500, toKj: 1000, minutes: 48, residualBpm: -3.2 },
    { fromKj: 1000, toKj: 1500, minutes: 41, residualBpm: -0.9 },
    { fromKj: 1500, minutes: 27, residualBpm: 2.4 },
  ],
};

/** Query seeds for every fitness hook (keys mirror features/fitness/useFitness.ts). */
export const fitnessQueries = (activityId = 'demo-ride-1'): Array<[readonly unknown[], unknown]> => [
  [['v2', 'fitness', 'hr-model', FITNESS_RANGE.from, FITNESS_RANGE.to], hrModelHistory],
  [['v2', 'fitness', 'state', 'latest'], trainingState],
  [['v2', 'fitness', 'forecast'], forecast],
  [['v2', 'fitness', 'blocks'], trainingBlocks],
  [['v2', 'fitness', 'ride', activityId], rideCardiacCost],
];
