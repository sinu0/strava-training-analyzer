import type { ApiShape, Schemas } from '@/types/schema';

// --- Workout Templates ---

export type WorkoutStep = ApiShape<Schemas['WorkoutStep'], {
  type: 'warmup' | 'interval' | 'steady' | 'cooldown' | 'recovery' | 'freeRide' | 'ramp' | 'intervalOn';
  name?: string;
  instructions?: string;
  durationType?: 'TIME' | 'OPEN' | 'LAP_BUTTON' | string;
  durationSec?: number;
  powerPctFtpLow?: number;
  powerPctFtpHigh?: number;
  heartRateBpmLow?: number;
  heartRateBpmHigh?: number;
  cadenceRpmLow?: number;
  cadenceRpmHigh?: number;
  repeat?: number;
  onDurationSec?: number;
  onPowerPctFtpLow?: number;
  onPowerPctFtpHigh?: number;
  onHeartRateBpmLow?: number;
  onHeartRateBpmHigh?: number;
  onCadenceRpmLow?: number;
  onCadenceRpmHigh?: number;
  offDurationSec?: number;
  offPowerPctFtpLow?: number;
  offPowerPctFtpHigh?: number;
  offHeartRateBpmLow?: number;
  offHeartRateBpmHigh?: number;
  offCadenceRpmLow?: number;
  offCadenceRpmHigh?: number;
}>;

export type WorkoutCategory =
  | 'RECOVERY'
  | 'ENDURANCE'
  | 'TEMPO'
  | 'SWEET_SPOT'
  | 'THRESHOLD'
  | 'VO2MAX'
  | 'ANAEROBIC'
  | 'SPRINT';

export type WorkoutTemplate = ApiShape<Schemas['WorkoutTemplateDto'], {
  revision?: number;
  category: WorkoutCategory;
  description: string | null;
  steps: WorkoutStep[];
}>;

// --- Training Plans ---

export type PlanStatus = 'PLANNED' | 'COMPLETED' | 'SKIPPED' | 'PARTIAL';
export type TrainingSessionRole =
  | 'LONG_ENDURANCE'
  | 'THRESHOLD_QUALITY'
  | 'VO2_QUALITY'
  | 'RECOVERY'
  | 'ENDURANCE';

export type TrainingPlan = ApiShape<Schemas['TrainingPlanDto'], {
  plannedType: string | null;
  plannedTss: number | null;
  plannedDurationMin: number | null;
  plannedDescription: string | null;
  actualActivityId: string | null;
  compliancePct: number | null;
  workoutTemplateId: string | null;
  workoutTemplateRevisionId?: string | null;
  workoutTemplateRevision?: number | null;
  workoutTemplateName: string | null;
  workoutStepsSnapshot?: WorkoutStep[];
  ftpWatts?: number | null;
  lthrBpm?: number | null;
  maxHrBpm?: number | null;
  restingHrBpm?: number | null;
  deliveryMethod?: string | null;
  deliveryStatus?: string | null;
  activityMatchStatus?: string | null;
  targetPowerLowW: number | null;
  targetPowerHighW: number | null;
  sessionRole?: TrainingSessionRole | null;
  status: PlanStatus;
  notes: string | null;
  createdAt?: Schemas['TrainingPlanDto']['createdAt'];
}>;

export type WorkoutExecutionStatus = 'READY' | 'RUNNING' | 'PAUSED' | 'COMPLETED' | 'ABORTED';

export type WorkoutExecution = ApiShape<Schemas['WorkoutExecutionDto'], {
  workoutTemplateRevision?: number | null;
  stepsSnapshot: WorkoutStep[];
  ftpWatts: number | null;
  lthrBpm: number | null;
  maxHrBpm: number | null;
  restingHrBpm: number | null;
  finishedAt: string | null;
  status: WorkoutExecutionStatus;
  runningSince: string | null;
  rpe: number | null;
  feeling: string | null;
  notes: string | null;
  activityId: string | null;
  deviceId?: string | null;
  deviceName?: string | null;
  deviceSeenAt?: string | null;
  complianceStatus: 'UNKNOWN' | 'PARTIAL' | 'COMPLETE';
  complianceScore: number | null;
}>;

export type WorkoutDeliveryCapability = ApiShape<Schemas['WorkoutDeliveryCapabilityDto'], {
  method: 'DOWNLOAD_FIT' | 'DOWNLOAD_ZWO' | 'ON_DEVICE' | 'GARMIN' | 'INTERVALS_ICU';
  status: 'AVAILABLE' | 'UNAVAILABLE';
  reason: string | null;
}>;

export type CalendarActivity = ApiShape<Schemas['CalendarActivitySummaryDto'], {
  durationMin: number | null;
  distanceKm: number | null;
  tss: number | null;
}>;

export type CalendarDay = ApiShape<Schemas['CalendarDayDto'], {
  sessions?: CalendarSession[];
  activities?: CalendarActivity[];
  planned: TrainingPlan | null;
  actual: CalendarActivity | null;
  compliance: number | null;
  execution?: TrainingExecutionAssessment | null;
  projection?: TrainingDayProjection | null;
  adjustment?: TrainingAdjustmentSuggestion | null;
}>;

export type CalendarSession = ApiShape<Schemas['CalendarSessionDto'], {
  planned: TrainingPlan;
  actual: CalendarActivity | null;
  compliance: number | null;
  execution?: TrainingExecutionAssessment | null;
}>;

export type TrainingDayProjection = ApiShape<Schemas['TrainingDayProjectionDto'], {
  plannedTss: number | null;
}>;

export type TrainingAdjustmentSuggestion = ApiShape<Schemas['TrainingAdjustmentSuggestionDto'], {
  memoryHint?: string | null;
}>;

export type RecordAdjustmentFeedbackRequest = ApiShape<Schemas['RecordAdjustmentFeedbackRequest'], {
  planId: string | null;
  feedback: 'ACCEPTED' | 'REJECTED';
}>;

export type TrainingExecutionAssessment = ApiShape<Schemas['TrainingExecutionAssessmentDto'], {
  score: number | null;
  availability?: string;
  algorithmVersion?: string;
  tssCompliance: number | null;
  durationCompliance: number | null;
  intervalCompliance?: number | null;
  zoneCompliance?: number | null;
  primaryLimiter?: string | null;
  nextDayAdvice?: string | null;
}>;
