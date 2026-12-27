import { Alert, Box, Button, CircularProgress, Container } from '@mui/material';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import ConfirmDialog from '@/components/common/ConfirmDialog';
import type { ActualPowerPoint } from '@/features/workout/chart/WorkoutPowerChart';
import { useLocalStorage } from '@/hooks/useLocalStorage';

import ActiveWorkoutNotice from './ActiveWorkoutNotice';
import TrainerCockpit from './cockpit/TrainerCockpit';
import { clampHrTarget, defaultHrTarget } from './devices/hrController';
import { spinDownActive } from './devices/types';
import { useTrainerSession } from './devices/useTrainerSession';
import { hrModeSummary, rideControlMode, SETTLE_SECONDS, type HrModeSample } from './hrModeSummary';
import { workoutMessages } from './messages';
import { clearActiveExecution, takeExecutionLock } from './offlineStore';
import { PEDALLING_MIN_WATTS, usePedalClock } from './pedalClock';
import { isRampTest, rampTestResult, withRampFtp } from './rampTest';
import { useRideRecording } from './recording/useRideRecording';
import { useStepCues } from './stepCues';
import { clearTrace, loadTrace, saveTrace } from './traceStore';
import { useWorkoutExecution } from './useWorkoutExecution';
import { sendExecutionMutation } from './workoutApi';
import { finishCompletes } from './workoutRunner';
import WorkoutSummary from './WorkoutSummary';

import type { RideSample } from './devices/trainerSession';

const TRACE_SAVE_MS = 15_000;
const HR_GAP_MS = 60_000;
/** Flywheel speed that still counts as rolling downhill in route mode. */
const COASTING_MIN_KPH = 8;

/** Taking the workout over (from a device or a tab) mounts the player afresh, so it loads the ride as it is now. */
export default function WorkoutPlayerPage() {
  const [attempt, setAttempt] = useState(0);
  return <WorkoutPlayer key={attempt} onTaken={() => setAttempt((count) => count + 1)} />;
}

function WorkoutPlayer({ onTaken }: { onTaken: () => void }) {
  const t = workoutMessages.useT();
  const { executionId = '' } = useParams();
  const navigate = useNavigate();
  // HR samples are recorded only while the trainer follows a heart-rate target
  const player = useWorkoutExecution(executionId, () => rideControlMode(hrSamples.current.length, routeSeconds.current, riddenMs.current / 1000));
  const execution = useMemo(() => withRampFtp(player.execution), [player.execution]);
  const profileFtp = player.execution?.ftpWatts ?? null;
  const riddenMs = useRef(0);
  riddenMs.current = execution?.workoutElapsedMs ?? 0;
  const recording = useRideRecording(execution ?? player.takenBy, player.takenBy != null);
  const [restored] = useState(() => loadTrace(executionId));
  const [actualPower, setActualPower] = useState<ActualPowerPoint[]>(restored.power);
  const ftpWatts = execution?.ftpWatts ?? null;
  const recordSample = recording.onSample;
  // seconds ridden in heart-rate mode, for the summary; the ref is read when the summary renders
  const hrTargetNow = useRef<number | null>(null);
  const hrSamples = useRef<HrModeSample[]>(restored.hr);
  const routeSeconds = useRef(restored.routeSeconds);
  const routeModeNow = useRef(false);
  const hrRun = useRef<{ startedAt: number; lastAt: number } | null>(null);

  // counts every recorded second, so the trace is saved even without FTP (no power points then)
  const [samplesSeen, setSamplesSeen] = useState(0);
  const [confirmAbort, setConfirmAbort] = useState(false);
  const onSample = useCallback((sample: RideSample) => {
    recordSample(sample);
    setSamplesSeen((count) => count + 1);
    if (routeModeNow.current) routeSeconds.current += 1;
    if (hrTargetNow.current != null) {
      // a gap over a minute (pause, ride left in another mode) restarts the settling minutes
      const run = hrRun.current;
      hrRun.current = run && sample.atMs - run.lastAt <= HR_GAP_MS ? { ...run, lastAt: sample.atMs } : { startedAt: sample.atMs, lastAt: sample.atMs };
      hrSamples.current.push({
        bpm: sample.heartRateBpm, watts: sample.powerWatts, targetBpm: hrTargetNow.current,
        settling: sample.atMs - hrRun.current.startedAt < SETTLE_SECONDS * 1000,
      });
    }
    if (sample.powerWatts != null && ftpWatts) {
      const point = { sec: sample.elapsedMs / 1000, pct: (sample.powerWatts / ftpWatts) * 100 };
      setActualPower((current) => [...current, point]);
    }
  }, [ftpWatts, recordSample]);

  const [storedHrTarget, setHrTarget] = useLocalStorage<number | null>('workout-hr-target', null);
  const hrTargetBpm = storedHrTarget ?? defaultHrTarget(execution?.lthrBpm);
  const trainer = useTrainerSession(execution, { onSample, onHeartbeat: player.reconcile, hrTargetBpm, restoredMetrics: restored.metrics, restoredRoute: restored.route, restoredMode: restored.mode });
  // persisted every 15 s, not every second (a 2-hour trace is a few hundred kB of JSON), and at once when the ride
  // ends (Android may kill the tab on the summary screen) or the control mode changes (a reload must not bring the old one back)
  const savedAt = useRef(0);
  const savedMode = useRef(restored.mode);
  const { metricsState, routeState, snapshot: { mode } } = trainer;
  const ended = execution?.status === 'COMPLETED' || execution?.status === 'ABORTED';
  useEffect(() => {
    if (!samplesSeen || (!ended && savedMode.current === mode && Date.now() - savedAt.current < TRACE_SAVE_MS)) return;
    savedAt.current = Date.now();
    savedMode.current = mode;
    saveTrace(executionId, { power: actualPower, hr: hrSamples.current, metrics: metricsState(), route: routeState(), routeSeconds: routeSeconds.current, mode });
  }, [samplesSeen, ended, actualPower, executionId, metricsState, routeState, mode]);

  routeModeNow.current = mode === 'route';
  hrTargetNow.current = mode === 'hr' ? trainer.snapshot.hr.targetBpm : null;
  const [autoPause, setAutoPause] = useLocalStorage('workout-auto-pause', true);
  const [cueVolume, setCueVolume] = useLocalStorage('workout-cue-volume', 0.6);
  useStepCues(execution, cueVolume);
  const { powerWatts, speedKph } = trainer.snapshot.live;
  // freewheeling down a hill of the route is riding: the clock stops with the flywheel, not with the pedals
  const coasting = mode === 'route' && (speedKph ?? 0) >= COASTING_MIN_KPH;
  const onAction = usePedalClock(execution, {
    powerWatts: coasting ? Math.max(powerWatts ?? 0, PEDALLING_MIN_WATTS) : powerWatts,
    trainerAttached: trainer.snapshot.devices.trainer != null || trainer.snapshot.devices.powerMeter != null,
    // pedalling through a spin-down must not start the ride clock
    enabled: autoPause && !spinDownActive(trainer.snapshot.devices.trainer?.spinDown),
    sendAction: player.sendAction,
  });

  if (player.loading) {
    return <Box sx={{ minHeight: '100dvh', display: 'grid', placeItems: 'center' }}><CircularProgress aria-label={t('player.loading')} /></Box>;
  }
  if (player.takenBy) {
    const { takenBy } = player;
    return (
      <Container sx={{ py: 6 }}>
        <ActiveWorkoutNotice execution={takenBy} onOpen={onTaken} onEnded={() => navigate(`/training/workouts/${takenBy.scheduledWorkoutId}`)} />
      </Container>
    );
  }
  if (player.locked) {
    const takeTab = () => { takeExecutionLock(executionId); onTaken(); };
    return <Container sx={{ py: 6 }}><Alert severity="warning" action={<Button color="inherit" size="small" onClick={takeTab}>{t('player.takeTab')}</Button>}>{t('player.lockedByOther')}</Alert></Container>;
  }
  if (player.loadError || !execution) {
    return <Container sx={{ py: 6 }}><Alert severity="error" action={<Button color="inherit" size="small" onClick={() => navigate('/training')}>{t('backToPlan')}</Button>}>{t('player.restoreFailed')}</Alert></Container>;
  }

  if (execution.status === 'COMPLETED' || execution.status === 'ABORTED') {
    const ride = trainer.snapshot.metrics.session;
    return (
      <WorkoutSummary
        execution={execution}
        rampTest={isRampTest(execution.workoutNameSnapshot) ? { result: rampTestResult(actualPower, ftpWatts), currentFtp: profileFtp } : undefined}
        hrMode={hrModeSummary(hrSamples.current)}
        ride={ride.durationSec > 0 ? { ...ride, ...(!profileFtp && { intensityFactor: null, tss: null }) } : null}
        fitDownloadUrl={recording.fitUrl}
        recordingState={recording.state}
        saving={player.saving}
        onSave={async (feedback) => {
          player.setSaving(true);
          try {
            await sendExecutionMutation(execution.id, 'feedback', feedback, 'PUT');
            await clearActiveExecution();
            localStorage.removeItem(`workout-start-key:${execution.scheduledWorkoutId}`);
            clearTrace(execution.id);
            navigate(`/training/workouts/${execution.scheduledWorkoutId}`);
          } finally {
            player.setSaving(false);
          }
        }}
      />
    );
  }

  return (
    <>
    <TrainerCockpit
      execution={execution}
      api={trainer}
      online={player.online}
      saving={player.saving}
      wakeMode={player.wakeMode}
      actualPower={actualPower}
      recording={recording.enabled}
      recordingLocked={recording.locked}
      recordingDegraded={recording.storageDegraded}
      onRecordingChange={recording.setEnabled}
      autoPause={autoPause}
      onAutoPauseChange={setAutoPause}
      cueVolume={cueVolume}
      onCueVolumeChange={setCueVolume}
      onHrTarget={(bpm) => setHrTarget(clampHrTarget(bpm))}
      onAction={onAction}
      onAbort={() => {
        // a ramp test always ends early: stopping is how it finishes
        if (finishCompletes(execution) || isRampTest(execution.workoutNameSnapshot)) player.complete();
        // not window.confirm: it blocks the page, so trainer and heart-rate samples stop while it is open
        else setConfirmAbort(true);
      }}
      onBack={() => navigate(`/training/workouts/${execution.scheduledWorkoutId}`)}
    />
    <ConfirmDialog
      open={confirmAbort}
      title={t('player.confirmAbortTitle')}
      message={t('player.confirmAbort')}
      confirmLabel={t('player.confirmAbortAction')}
      onConfirm={() => { setConfirmAbort(false); player.abort(); }}
      onClose={() => setConfirmAbort(false)}
    />
    </>
  );
}
