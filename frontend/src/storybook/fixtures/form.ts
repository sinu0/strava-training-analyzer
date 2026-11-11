import type {
  ActivityForm, DailyForm, FormHistory, FormModelStatus, FormValidation,
} from '@/features/form/types';
import { formQueryKeys } from '@/features/form/useForm';

/** Demo data for the day-form model (features/form). Stories render on 2026-11-11. */
export const FORM_RANGE = { from: '2026-08-13', to: '2026-11-11' } as const;

function day(offset: number): string {
  const date = new Date(`${FORM_RANGE.from}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

// A scored ride roughly every 2 days; deviation oscillates ±6 % around a slowly rising trend.
export const formDays: DailyForm[] = Array.from({ length: 45 }, (_, index) => {
  const deviationPct = Math.round((Math.sin(index / 2.3) * 5 + (index % 7 === 3 ? -3 : 0)) * 10) / 10;
  return {
    date: day(index * 2),
    activityCount: 1,
    effortCount: 6 + (index % 5),
    confidence: 0.72,
    deviationPct,
    formIndexPct: deviationPct + 0.4,
    trendPct: Math.round((Math.sin(index / 6) * 2.5 + index * 0.04) * 10) / 10,
    zScore: deviationPct / 3,
    formClass: deviationPct >= 3 ? 'GOOD' : deviationPct <= -3 ? 'BAD' : 'NORMAL',
    afterBreak: index === 20,
  };
});

export const formValidation: FormValidation = {
  splitHalf: { correlation: 0.71, rides: 128, spearmanBrown: 0.83 },
  persistence: [
    { gapFromDays: 0, gapToDays: 2, pairs: 96, correlation: 0.31 },
    { gapFromDays: 3, gapToDays: 7, pairs: 140, correlation: 0.12 },
  ],
  speedPowerAgreement: { correlation: 0.58, n: 128 },
  tsb: { correlation: 0.14, n: 128 },
  atl: { correlation: -0.09, n: 128 },
  restDays: [
    { fromDays: 0, toDays: 1, days: 61, meanDeviationPct: -0.8 },
    { fromDays: 2, toDays: 3, days: 34, meanDeviationPct: 1.1 },
    { fromDays: 4, toDays: 7, days: 18, meanDeviationPct: 2.3 },
    { fromDays: 8, toDays: 365, days: 6, meanDeviationPct: -2.7 },
  ],
  dayClasses: { GOOD: 22, NORMAL: 71, BAD: 19, UNKNOWN: 4 },
};

export const formModel: FormModelStatus = {
  enabled: true,
  status: 'COMPLETED',
  modelVersion: 'form-2026.11.09',
  trainedAt: '2026-11-09T05:12:00Z',
  completedAt: '2026-11-09T05:14:21Z',
  rowCount: 1842,
  targets: [
    { target: 'speed', champion: 'lightgbm', championMae: 0.038, baselineMae: 0.052, scoredRows: 1842, trusted: true },
    { target: 'power', champion: 'baseline', championMae: 0.061, baselineMae: 0.061, scoredRows: 912, trusted: false },
  ],
  validation: formValidation,
};

export const trainingFormModel: FormModelStatus = {
  ...formModel,
  status: 'RUNNING',
  activeJob: { id: 'job-form-1', jobType: 'FORM_MODEL', status: 'RUNNING', stage: 'HR_MODEL', startedAt: '2026-11-11T07:30:00Z' },
};

export const untrainedFormModel: FormModelStatus = { enabled: true, status: 'NEVER' };
export const disabledFormModel: FormModelStatus = { enabled: false };
export const failedFormModel: FormModelStatus = { ...formModel, status: 'FAILED', errorMessage: 'ML sidecar unreachable (connection refused)' };

export const formHistory: FormHistory = {
  from: FORM_RANGE.from,
  to: FORM_RANGE.to,
  days: formDays,
  best: [
    { activityId: 'demo-ride-7', activityName: 'Kampinos tempo loop', date: '2026-10-18', deviationPct: 7.2, formClass: 'GOOD' },
    { activityId: 'demo-ride-3', activityName: 'Saturday group ride', date: '2026-09-27', deviationPct: 6.1, formClass: 'GOOD' },
    { activityId: 'demo-ride-9', activityName: 'Vistula embankment', date: '2026-08-30', deviationPct: 5.4, formClass: 'GOOD' },
  ],
  worst: [
    { activityId: 'demo-ride-4', activityName: 'Windy recovery spin', date: '2026-10-02', deviationPct: -6.8, formClass: 'BAD' },
    { activityId: 'demo-ride-5', activityName: 'Commute after night shift', date: '2026-09-11', deviationPct: -5.2, formClass: 'BAD' },
  ],
};

export const activityForm: ActivityForm = {
  modelVersion: 'form-2026.11.09',
  summary: {
    activityId: 'demo-ride-1', activityName: 'Kampinos tempo loop', date: '2026-11-10',
    deviationPct: 4.3, formIndexPct: 3.8, confidence: 0.78, effortCount: 7, formClass: 'GOOD', afterBreak: false,
  },
  efforts: [
    { effortId: 'e1', segmentId: 101, segmentName: 'Sprint w Truskawiu', actualSpeedKmh: 38.4, expectedSpeedKmh: 36.1, speedDeltaPct: 6.4, powerDeltaPct: 5.1 },
    { effortId: 'e2', segmentId: 102, segmentName: 'Prosta w Palmirach', actualSpeedKmh: 35.2, expectedSpeedKmh: 34.0, speedDeltaPct: 3.5 },
    { effortId: 'e3', segmentId: 103, segmentName: 'Leśny podjazd', actualSpeedKmh: 21.7, expectedSpeedKmh: 22.4, speedDeltaPct: -3.1, powerDeltaPct: -1.2 },
    { effortId: 'e4', segmentId: 104, segmentName: 'Ciągnięcie do Izabelina', actualSpeedKmh: 33.8, expectedSpeedKmh: 32.5, speedDeltaPct: 4.0 },
    { effortId: 'e5', segmentId: 105, segmentName: 'Pagórki Lipków', actualSpeedKmh: 31.9, expectedSpeedKmh: 31.2, speedDeltaPct: 2.2 },
    { effortId: 'e6', segmentId: 106, actualSpeedKmh: 29.4, expectedSpeedKmh: 28.1, speedDeltaPct: 4.6 },
    { effortId: 'e7', segmentId: 107, segmentName: 'Ostatnia prosta', actualSpeedKmh: 36.7, expectedSpeedKmh: 34.9, speedDeltaPct: 5.2 },
  ],
};

/** Query seeds for every form hook (keys from features/form/useForm.ts). */
export const formQueries = (activityId = 'demo-ride-1'): Array<[readonly unknown[], unknown]> => [
  [formQueryKeys.model, formModel],
  [formQueryKeys.history(FORM_RANGE.from, FORM_RANGE.to), formHistory],
  [formQueryKeys.activity(activityId), activityForm],
];
