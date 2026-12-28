import { stepsToSegments } from '@/features/workout/chart/workoutChartUtils';
import type { ActualPowerPoint } from '@/features/workout/chart/WorkoutPowerChart';
import { type WorkoutExecution, type WorkoutStep } from '@/types/training';
import type { PowerProfileSegment, PowerZone, StepListItem, Tone } from '@/ui';
import { getZoneForPower } from '@/utils/workoutCategory';

import { deviceStateText, deviceTone } from './deviceLabels';
import { formatClock, formatDurationShort, stepLabel, stepTargetText } from './format';
import { hrPowerBounds } from '../devices/hrController';
import { countdownBeat } from '../stepCues';
import { totalWorkoutDurationMs } from '../workoutRunner';

import type { Cue } from './cues';
import type { cockpitMessages } from './messages';
import type { Compliance } from '../devices/liveMetrics';
import type { ControlMode, SessionSnapshot } from '../devices/trainerSession';
import type { DeviceKind, DeviceStatus } from '../devices/types';
import type { WakeMode } from '../useWorkoutExecution';

export interface CockpitModelInput {
  execution: WorkoutExecution;
  snapshot: SessionSnapshot;
  /** The sustained cue (`useSustainedCue`), or null. */
  cue: Cue | null;
  online: boolean;
  saving: boolean;
  wakeMode: WakeMode;
  recording: boolean;
  recordingDegraded: boolean;
  actualPower: ActualPowerPoint[];
  /** Route mode: share of the real gradient the trainer reproduces (%). */
  routeDifficultyPct?: number;
  locale: string;
  /** Translator of the active language (`cockpitMessages.useT()`). */
  t: ReturnType<typeof cockpitMessages.useT>;
}

export interface CockpitPill {
  key: string;
  label: string;
  tone: Tone;
  /** Longer explanation shown on hover. */
  hint?: string;
}

/** Display-ready cockpit (`CockpitView` props): strings and tones only, icons are picked by the view from the keys. */
export interface CockpitViewModel {
  title: string;
  /** Session state worth a glance: offline, recording in memory, saving, screen lock not held. Empty when all is well. */
  status: CockpitPill[];
  devices: Array<CockpitPill & { kind: DeviceKind }>;
  recording: boolean;
  noDevices: boolean;
  controlError: string | null;
  live: {
    cadence: { value: string; hint: string };
    power: { value: string; tone: Tone | undefined; target: { label: string; tone: Tone } | null };
    heartRate: { value: string; hint: string; tone: Tone | undefined };
  };
  cue: Cue | null;
  stats: Array<{ key: 'time' | 'distance' | 'work' | 'tss'; label: string; value: string; unit?: string }>;
  step: {
    count: string;
    zone: string;
    title: string;
    duration: string;
    watts: string;
    countdown: string;
    countdownLabel: string;
    /** 0–1 of the current step; 0 for a lap step. */
    progress: number;
    scale: [string, string];
    next: string;
    summary: string;
    note: string | null;
    /** The 3-2-1 countdown before the step ends runs: the block flashes with the beeps. */
    flash: boolean;
  };
  plan: { remaining: string; steps: StepListItem[] };
  control: {
    mode: ControlMode;
    canErg: boolean;
    canResistance: boolean;
    /** Heart-rate mode drives the trainer through ERG. */
    canHr: boolean;
    canRoute: boolean;
    hint: string;
    /** "Cel tętna: 130 bpm". */
    hrTargetLabel: string;
    /** "ERG 273 W" while the trainer holds a target. */
    ergBadge: string | null;
    resistancePct: number;
    resistanceLabel: string;
  };
  profile: { segments: PowerProfileSegment[]; progress: number; trace: Array<{ sec: number; level: number }> };
  /** `intensity` shows the heart-rate target in heart-rate mode, where ± moves it instead of the power, and the difficulty in route mode. */
  dock: { paused: boolean; lapStep: boolean; intensity: string };
}

/** Pulse within ±3 bpm of the target counts as on target. */
const HR_TOLERANCE_BPM = 3;
function hrCompliance(bpm: number | null, targetBpm: number): Compliance {
  if (bpm == null) return 'unknown';
  if (bpm < targetBpm - HR_TOLERANCE_BPM) return 'below';
  return bpm > targetBpm + HR_TOLERANCE_BPM ? 'above' : 'in';
}

const COMPLIANCE_TONE: Record<Compliance, Tone> = { in: 'success', below: 'warning', above: 'error', unknown: 'neutral' };
const RAMPS = new Set(['warmup', 'ramp', 'cooldown']);

const stepPct = (step: WorkoutStep) => {
  const low = step.powerPctFtpLow ?? step.onPowerPctFtpLow;
  const high = step.powerPctFtpHigh ?? step.onPowerPctFtpHigh ?? low;
  return low == null || high == null ? null : (low + high) / 2;
};
const stepDurationSec = (step: WorkoutStep) =>
  (step.repeat && step.onDurationSec ? step.repeat * (step.onDurationSec + (step.offDurationSec ?? 0)) : step.durationSec ?? 0);
const lapStep = (step: WorkoutStep | undefined) => step?.durationSec == null || step.durationType === 'LAP_BUTTON' || step.durationType === 'OPEN';
const zoneOf = (level: number) => getZoneForPower(level) as PowerZone;

/** Workout steps → profile bars. Ramps become one stair a minute (2–10), rising or falling as the ERG target does; lap steps have no length. */
export function profileSegments(steps: WorkoutStep[]): PowerProfileSegment[] {
  return stepsToSegments(steps).filter((s) => s.endSec > s.startSec).flatMap((s) => {
    const durationSec = s.endSec - s.startSec;
    if (!RAMPS.has(s.type) || s.powerLow === s.powerHigh) {
      const level = (s.powerLow + s.powerHigh) / 2;
      return [{ durationSec, level, zone: zoneOf(level) }];
    }
    const n = Math.min(10, Math.max(2, Math.round(durationSec / 60)));
    const [from, to] = s.type === 'cooldown' ? [s.powerHigh, s.powerLow] : [s.powerLow, s.powerHigh];
    return Array.from({ length: n }, (_, i) => {
      const level = from + ((to - from) * (i + 0.5)) / n;
      return { durationSec: durationSec / n, level, zone: zoneOf(level) };
    });
  });
}

function deviceLabel(status: DeviceStatus | undefined, fallback: string, statusText: string) {
  if (status?.state !== 'CONNECTED') return statusText;
  return `${status.name ?? fallback}${status.batteryPct != null ? ` · ${status.batteryPct}%` : ''}`;
}

/** Maps the runner execution and the trainer session onto `CockpitView` props (pure; `TrainerCockpit` feeds it). */
export function buildCockpitModel(input: CockpitModelInput): CockpitViewModel {
  const { execution, snapshot, t, locale } = input;
  const { live, metrics, target, compliance, devices } = snapshot;
  const steps = execution.stepsSnapshot;
  const index = execution.currentStepIndex;
  const step = steps[index];
  const next = steps[index + 1];
  const adjustment = execution.intensityAdjustmentPct;
  const dash = (value: number | null | undefined) => (value == null ? '—' : String(value));
  const avgMax = (avg: number | null, max: number | null) => t('liveMetrics.avgMax', { avg: dash(avg), max: dash(max) });

  const status: CockpitPill[] = [];
  if (!input.online) status.push({ key: 'offline', label: t('trainerCockpit.offline'), tone: 'warning' });
  if (input.recordingDegraded) status.push({ key: 'memory', label: t('trainerCockpit.recordingInMemory'), tone: 'warning' });
  if (input.saving) status.push({ key: 'saving', label: t('trainerCockpit.saving'), tone: 'neutral' });
  if (input.wakeMode !== 'ACTIVE') {
    const fallback = input.wakeMode === 'FALLBACK';
    status.push({ key: 'wake', label: fallback ? t('trainerCockpit.wakeFallback') : t('trainerCockpit.wakeOff'), tone: 'neutral', hint: fallback ? t('trainerCockpit.wakeFallbackHint') : undefined });
  }

  const trainer = devices.trainer;
  const strap = devices.heartRate;
  const pedals = devices.powerMeter;
  const connected = trainer?.state === 'CONNECTED';
  const hrMode = snapshot.mode === 'hr';
  const hrTarget = snapshot.hr.targetBpm;
  const route = snapshot.mode === 'route' ? snapshot.route : null;
  const difficulty = input.routeDifficultyPct ?? 100;
  const pulseCompliance = hrCompliance(live.heartRateBpm, hrTarget);
  const bounds = hrPowerBounds(execution.ftpWatts);

  const stepTarget = stepTargetText(step, execution.ftpWatts, adjustment);
  const nextTarget = stepTargetText(next, execution.ftpWatts, adjustment);
  const durationMs = lapStep(step) ? null : step!.durationSec! * 1000;
  const avgPct = step ? stepPct(step) : null;
  const zone = avgPct != null ? getZoneForPower(avgPct) : null;
  const totalMs = totalWorkoutDurationMs(steps);
  const remainingMs = steps.slice(index).reduce((total, s) => total + stepDurationSec(s) * 1000, 0) - execution.stepElapsedMs;
  const decimal = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const { session } = metrics;

  const segments = profileSegments(steps);
  const profileSec = segments.reduce((sum, s) => sum + s.durationSec, 0);

  return {
    title: execution.workoutNameSnapshot,
    status,
    devices: [
      { kind: 'trainer', key: 'trainer', tone: deviceTone(trainer),
        label: deviceLabel(trainer, t('deviceBar.trainerFallback'), t('deviceBar.trainerStatus', { status: deviceStateText(trainer) })) },
      { kind: 'heartRate', key: 'heartRate', tone: deviceTone(strap),
        label: deviceLabel(strap, t('deviceBar.hrFallback'), t('deviceBar.hrStatus', { status: deviceStateText(strap) })) },
      // optional extra: no "not connected" chip for riders without power pedals
      ...(pedals ? [{ kind: 'powerMeter' as const, key: 'powerMeter', tone: deviceTone(pedals),
        label: deviceLabel(pedals, t('deviceBar.powerMeterFallback'), t('deviceBar.powerMeterStatus', { status: deviceStateText(pedals) })) }] : []),
    ],
    recording: input.recording,
    noDevices: !trainer && !strap && !pedals,
    controlError: snapshot.controlError,
    live: {
      cadence: { value: dash(live.cadenceRpm), hint: t('liveMetrics.avg', { value: dash(metrics.step.avgCadence) }) },
      power: {
        value: dash(live.powerWatts),
        tone: live.powerWatts == null ? undefined : compliance === 'in' || compliance === 'unknown' ? 'primary' : COMPLIANCE_TONE[compliance],
        // in heart-rate mode the target of the moment is the pulse: every view showing the target shows it
        target: hrMode
          ? { label: t('liveMetrics.hrTargetCompliance', { bpm: hrTarget, compliance: t(`liveMetrics.complianceLabel.${pulseCompliance}`) }), tone: COMPLIANCE_TONE[pulseCompliance] }
          : route ? { label: t('controlMode.routeGrade', { grade: decimal.format(route.gradePct) }), tone: 'primary' }
          : target ? { label: t('liveMetrics.targetCompliance', { watts: target.watts, compliance: t(`liveMetrics.complianceLabel.${compliance}`) }), tone: COMPLIANCE_TONE[compliance] } : null,
      },
      heartRate: {
        value: dash(live.heartRateBpm),
        hint: hrMode ? t('controlMode.hrTarget', { bpm: hrTarget }) : avgMax(metrics.step.avgHeartRate, session.maxHeartRate),
        tone: live.heartRateBpm == null ? undefined : hrMode ? COMPLIANCE_TONE[pulseCompliance] : 'error',
      },
    },
    cue: input.cue,
    stats: [
      { key: 'time', label: t('sessionStats.timeLabel'), value: formatClock(execution.workoutElapsedMs), unit: totalMs ? t('sessionStats.timeUnit', { total: formatClock(totalMs) }) : undefined },
      { key: 'distance', label: t('sessionStats.distanceLabel'), value: decimal.format(session.distanceKm), unit: 'km' },
      { key: 'work', label: t('sessionStats.workLabel'), value: String(Math.round(session.kilojoules)), unit: 'kJ' },
      { key: 'tss', label: t('sessionStats.loadLabel'), value: session.tss != null ? String(Math.round(session.tss)) : '—' },
    ],
    step: {
      count: t('stepCard.stepCount', { current: Math.min(index + 1, steps.length), total: steps.length }),
      zone: zone ? `${zone} · ${stepTarget.pct}` : stepTarget.pct,
      title: stepLabel(step, index),
      duration: formatDurationShort(step?.durationSec),
      watts: stepTarget.watts,
      countdown: formatClock(durationMs ? durationMs - execution.stepElapsedMs : execution.stepElapsedMs),
      countdownLabel: durationMs ? t('stepCard.untilStepEnd') : t('stepCard.stepTime'),
      progress: durationMs ? Math.min(1, execution.stepElapsedMs / durationMs) : 0,
      scale: [formatClock(execution.stepElapsedMs), durationMs ? formatClock(durationMs) : 'LAP'],
      next: t('stepCard.next', { label: `${stepLabel(next, index + 1)}${next ? ` · ${formatDurationShort(next.durationSec)}${nextTarget.watts !== '—' ? ` @ ${nextTarget.watts} W` : ''}` : ''}` }),
      summary: t('liveMetrics.stepSummary', { summary: avgMax(metrics.step.avgPower, metrics.step.maxPower), np: dash(session.normalizedPower) }),
      note: step?.instructions ?? null,
      flash: countdownBeat(execution) != null,
    },
    plan: {
      remaining: t('intervalList.remaining', { time: formatClock(Math.max(0, remainingMs)) }),
      steps: steps.map((s, i) => {
        const pct = stepPct(s);
        const text = stepTargetText(s, execution.ftpWatts, adjustment);
        return {
          name: `${s.repeat ? `${s.repeat}× ` : ''}${stepLabel(s, i)}`,
          duration: s.repeat && s.onDurationSec ? `${formatDurationShort(s.onDurationSec)} / ${formatDurationShort(s.offDurationSec ?? 0)}` : formatDurationShort(s.durationSec),
          target: text.watts !== '—' ? `${text.watts} W` : text.pct,
          zone: pct != null ? zoneOf(pct) : null,
          state: i < index ? 'done' : i === index ? 'current' : 'upcoming',
        };
      }),
    },
    control: {
      mode: snapshot.mode,
      canErg: Boolean(connected && trainer.capabilities.erg),
      canResistance: Boolean(connected && trainer.capabilities.resistance),
      canHr: Boolean(connected && trainer.capabilities.erg),
      canRoute: Boolean(connected && trainer.capabilities.simulation),
      hint: !connected ? t('controlMode.needsConnection')
        : hrMode ? (live.heartRateBpm == null ? t('controlMode.hrNoPulse')
          : snapshot.hr.outOfReach === 'ceiling' ? t('controlMode.hrAtCeiling', { watts: bounds.ceiling })
            : snapshot.hr.outOfReach === 'floor' ? t('controlMode.hrAtFloor', { watts: bounds.floor })
              : t('controlMode.hrHint', { bpm: hrTarget, floor: bounds.floor, ceiling: bounds.ceiling }))
        : snapshot.mode === 'route' ? (!route ? t('controlMode.routePick')
          : route.meters >= route.totalMeters ? t('controlMode.routeFinished', { total: decimal.format(route.totalMeters / 1000) })
            : t('controlMode.routeRiding', { done: decimal.format(route.meters / 1000), total: decimal.format(route.totalMeters / 1000), grade: decimal.format(route.trainerGradePct), difficulty }))
        : snapshot.mode === 'erg' ? (target ? (snapshot.ergCorrectionWatts ? t('controlMode.ergCorrected', { watts: target.watts, sent: target.watts + snapshot.ergCorrectionWatts }) : t('controlMode.ergHoldsTarget', { watts: target.watts })) : t('controlMode.ergNoTarget'))
          : snapshot.mode === 'resistance' ? t('controlMode.resistanceHint') : t('controlMode.freeHint'),
      hrTargetLabel: t('controlMode.hrTarget', { bpm: hrTarget }),
      ergBadge: (snapshot.mode === 'erg' || hrMode) && trainer?.targetWatts != null ? t('controlMode.ergBadge', { watts: trainer.targetWatts }) : null,
      resistancePct: snapshot.resistancePct,
      resistanceLabel: t('controlMode.resistancePct', { pct: snapshot.resistancePct }),
    },
    profile: {
      segments,
      progress: profileSec ? Math.min(1, execution.workoutElapsedMs / 1000 / profileSec) : 0,
      trace: input.actualPower.filter((p) => p.sec <= profileSec).map((p) => ({ sec: p.sec, level: p.pct })),
    },
    dock: { paused: execution.status === 'PAUSED', lapStep: lapStep(step), intensity: hrMode ? `${hrTarget} bpm` : snapshot.mode === 'route' ? `${difficulty}%` : `${adjustment >= 0 ? '+' : ''}${adjustment}%` },
  };
}
