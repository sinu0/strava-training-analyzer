import type { WeatherIconKind } from '@/constants/weatherIcons';
import type { ApiShape, Schemas } from '@/types/schema';
import type { PowerProfileSegment, Tone } from '@/ui';


/** Row icons of the Today list; the view maps a key to a component. */
export type TodayListIcon = 'recovery' | 'load' | 'next' | 'weather' | 'forecast' | 'decision';

export type DataAvailability = 'UNKNOWN' | 'PARTIAL' | 'AVAILABLE';
export type ConfidenceLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export type TodayActivity = ApiShape<Schemas['ActivitySummaryDto'], {
  indoor?: boolean;
  movingTimeSec?: number | null;
  distanceM?: number | null;
  elevationGainM?: number | null;
  avgHeartrate?: number | null;
  avgPowerW?: number | null;
  trainingScore?: number | null;
  primaryBenefit?: string | null;
  summaryPolyline?: string | null;
  avgSpeedMs?: Schemas['ActivitySummaryDto']['avgSpeedMs'];
  calories?: Schemas['ActivitySummaryDto']['calories'];
  deviceWatts?: Schemas['ActivitySummaryDto']['deviceWatts'];
  externalId?: Schemas['ActivitySummaryDto']['externalId'];
  newRecordCount?: Schemas['ActivitySummaryDto']['newRecordCount'];
  photoUrls?: Schemas['ActivitySummaryDto']['photoUrls'];
  segmentCount?: Schemas['ActivitySummaryDto']['segmentCount'];
}>;

export type TodayRecommendation = ApiShape<Schemas['RecommendationDto'], {
  decision?: string | null;
  sessionType?: string | null;
  durationMinutes?: number | null;
  targetTss?: number | null;
  description?: string | null;
  algorithmVersion?: Schemas['RecommendationDto']['algorithmVersion'];
  confidence?: Schemas['RecommendationDto']['confidence'];
}>;

export type TodayEvidence = ApiShape<Schemas['EvidenceDto']>;

/** The parts of `LoadSnapshotDto` / `TrainingPlanDto` Today reads (a renamed backend field fails to compile). */
export type TodayLoad = Pick<ApiShape<Schemas['LoadSnapshotDto']>, 'ctl42' | 'atl7' | 'form' | 'asOf'>;

export type TodayTraining = Pick<ApiShape<Schemas['TrainingPlanDto'], {
  plannedTss?: number | null;
  plannedDurationMin?: number | null;
  plannedDescription?: string | null;
  workoutTemplateName?: string | null;
}>, 'id' | 'date' | 'plannedType' | 'plannedTss' | 'plannedDurationMin' | 'plannedDescription' | 'workoutTemplateName'>;

export type TodayResponse = ApiShape<Schemas['TodayDto'], {
  timezone?: string;
  asOf: string;
  dataStatus: DataAvailability;
  recommendation?: TodayRecommendation | null;
  evidence: TodayEvidence[];
  confidence: {
    level: ConfidenceLevel;
    reasons: string[];
  };
  lastActivity?: TodayActivity | null;
  load?: TodayLoad | null;
  nextTraining?: TodayTraining | null;
  sync: {
    status: string;
    lastSyncAt?: string | null;
    imported: number;
    skipped: number;
    rateLimitResetsAt?: string | null;
  };
}>;

/** A labelled figure on the Today screen, already formatted ("34,4" + "km"). */
export interface TodayFigure {
  key: string;
  label: string;
  value: string;
  unit?: string;
  hint?: string;
}

export interface TodayAction {
  label: string;
  to?: string;
  onClick?: () => void;
}

export interface TodayVerdict {
  label: string;
  tone: Tone;
}

/** Everything `TodayView` shows, display-ready; `TodayPage` maps the hooks onto it. Sections are null when there is no data. */
export interface TodayViewModel {
  dateLabel: string;
  title: string;
  lead: string;
  /** Scenic illustration URL. */
  backdrop: string;
  readiness: { label: string; score: number | null; emptyLabel: string; verdict?: TodayVerdict };
  recommendation: {
    eyebrow: string;
    title: string;
    body?: string;
    facts?: TodayFigure[];
    profile?: PowerProfileSegment[];
    profileLabel?: string;
    primary?: TodayAction;
    secondary?: TodayAction;
    /** Shown next to the actions, e.g. rest is recommended but a workout is planned. */
    warning?: string;
  };
  state: {
    title: string;
    description: string;
    figures: TodayFigure[];
    verdict?: TodayVerdict;
    trend: number[];
    trendLabel: string | null;
  } | null;
  lastRide: { eyebrow: string; title: string; figures: TodayFigure[]; details: TodayAction } | null;
  /** `value`: text; `null` = no value (view shows the empty marker); omitted = nothing. */
  /** `progress` 0–100 draws a track under the value (how far the data is from complete). */
  list: Array<{ key: string; icon: TodayListIcon; label: string; description?: string; items?: string[]; value?: string | null; progress?: number; to?: string }>;
  load: {
    title: string;
    verdict?: TodayVerdict;
    figures: Array<{ key: string; label: string; value: string; delta?: string; deltaTone?: Tone }>;
  } | null;
  weather: {
    title: string;
    windowLabel: string;
    window: string;
    summary?: string;
    hours: Array<{ hour: string; icon: WeatherIconKind; value: string; selected?: boolean; ariaLabel: string }>;
    to?: string;
  } | null;
  nextWorkout: { title: string; date?: string; name: string; meta: string; profile: PowerProfileSegment[]; to?: string } | null;
}
