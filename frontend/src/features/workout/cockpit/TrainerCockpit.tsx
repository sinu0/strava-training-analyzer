import { Box } from '@mui/material';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';

import type { ActualPowerPoint } from '@/features/workout/chart/WorkoutPowerChart';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { getLocale } from '@/i18n';
import type { WorkoutExecution } from '@/types/training';

import CockpitMediaView from './CockpitMediaView';
import { buildCockpitModel } from './cockpitModel';
import CockpitView from './CockpitView';
import { computeCue, useSustainedCue } from './cues';
import DeviceSheet from './DeviceSheet';
import { useFloatingHud } from './media/floatingHud';
import MediaDock from './media/MediaDock';
import { useFullscreen } from './media/useFullscreen';
import { cockpitMessages } from './messages';
import { useRideRoute } from './useRideRoute';

import type { TrainerSessionApi } from '../devices/useTrainerSession';
import type { WakeMode, WorkoutAction } from '../useWorkoutExecution';

// leaflet comes with it, so only a rider who picks route mode loads it
const RoutePanel = lazy(() => import('./RoutePanel'));

interface TrainerCockpitProps {
  execution: WorkoutExecution;
  api: TrainerSessionApi;
  online: boolean;
  saving: boolean;
  wakeMode: WakeMode;
  actualPower: ActualPowerPoint[];
  recording: boolean;
  recordingLocked: boolean;
  recordingDegraded?: boolean;
  onRecordingChange(value: boolean): void;
  autoPause: boolean;
  onAutoPauseChange(value: boolean): void;
  /** Step cue volume 0–1. */
  cueVolume: number;
  onCueVolumeChange(value: number): void;
  /** New heart-rate target (bpm) for the heart-rate mode. */
  onHrTarget(bpm: number): void;
  onAction(type: WorkoutAction, delta?: number): void;
  onAbort(): void;
  onBack(): void;
}

function isTyping(target: EventTarget | null) {
  return target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
}

/**
 * Adapter of the trainer cockpit: the runner execution and the trainer session in, `CockpitView` props out
 * (`buildCockpitModel`). Owns the device sheet, the sustained cue and the keyboard shortcuts.
 */
export default function TrainerCockpit({
  execution, api, online, saving, wakeMode, actualPower, recording, recordingLocked, recordingDegraded = false, onRecordingChange, autoPause, onAutoPauseChange, cueVolume, onCueVolumeChange, onHrTarget, onAction, onAbort, onBack,
}: TrainerCockpitProps) {
  const t = cockpitMessages.useT();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [mediaMode, setMediaMode] = useState(false);
  const [mediaOpened, setMediaOpened] = useState(false);
  const fullscreen = useFullscreen();
  const { snapshot } = api;
  const step = execution.stepsSnapshot[execution.currentStepIndex];
  const paused = execution.status === 'PAUSED';
  const trainer = snapshot.devices.trainer;
  const ergActive = snapshot.mode === 'erg' && trainer?.state === 'CONNECTED' && trainer.capabilities.erg && snapshot.target != null;
  const cue = useSustainedCue(computeCue({
    ergActive, compliance: snapshot.compliance, target: snapshot.target,
    powerWatts: snapshot.live.powerWatts, cadenceRpm: snapshot.live.cadenceRpm, step,
  }), Date.now());

  const hrMode = snapshot.mode === 'hr';
  const hrTarget = snapshot.hr.targetBpm;
  const routeMode = snapshot.mode === 'route';
  const [difficulty, setDifficulty] = useLocalStorage('workout-route-difficulty', 100);
  const { setRoute, setRouteDifficulty } = api;
  const rideRoute = useRideRoute(routeMode);
  const { route, rideable } = rideRoute;
  useEffect(() => { setRoute(route && rideable ? route : null); }, [setRoute, route, rideable]);
  useEffect(() => { setRouteDifficulty(difficulty); }, [setRouteDifficulty, difficulty]);
  // where workout power targets are ignored, ± (dock buttons, arrow keys) moves the pulse target or the route difficulty
  const intensity = useCallback((delta: number) => {
    if (hrMode) onHrTarget(hrTarget + Math.sign(delta) * 2);
    else if (routeMode) setDifficulty((current) => Math.max(0, Math.min(100, current + Math.sign(delta) * 10)));
    else onAction('INTENSITY', delta);
  }, [hrMode, hrTarget, onAction, onHrTarget, routeMode, setDifficulty]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (isTyping(event.target) || sheetOpen) return;
      if (event.key === ' ') { event.preventDefault(); onAction(paused ? 'RESUME' : 'PAUSE'); }
      else if (event.key === 'ArrowUp') { event.preventDefault(); intensity(1); }
      else if (event.key === 'ArrowDown') { event.preventDefault(); intensity(-1); }
      else if (event.key === 'ArrowRight') onAction('SKIP_STEP');
      else if (event.key === 'ArrowLeft') onAction('PREVIOUS_STEP');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [intensity, onAction, paused, sheetOpen]);

  const model = buildCockpitModel({
    execution, snapshot, cue, online, saving, wakeMode, recording, recordingDegraded, actualPower, routeDifficultyPct: difficulty, locale: getLocale(), t,
  });

  const floating = useFloatingHud({
    power: model.live.power.value, powerTone: model.live.power.tone,
    target: model.live.power.target?.label ?? null, targetTone: model.live.power.target?.tone,
    heartRate: model.live.heartRate.value, countdown: model.step.countdown, step: model.step.title,
  });

  const sheet = (
    <DeviceSheet open={sheetOpen} onClose={() => setSheetOpen(false)} api={api}
      recording={recording} recordingLocked={recordingLocked} onRecordingChange={onRecordingChange}
      autoPause={autoPause} onAutoPauseChange={onAutoPauseChange} cueVolume={cueVolume} onCueVolumeChange={onCueVolumeChange}
      calibrationLocked={execution.status === 'RUNNING'} />
  );
  const togglePause = () => onAction(paused ? 'RESUME' : 'PAUSE');

  // once opened, media stays mounted while the rider is on the full cockpit (changing the control mode, say),
  // so the video keeps its place instead of starting over
  const mediaView = mediaOpened ? (
    <Box sx={{ display: mediaMode ? 'contents' : 'none' }}>
      <CockpitMediaView
        model={model} sheet={mediaMode ? sheet : null} fullscreen={fullscreen} floating={floating} media={<MediaDock paused={paused} ducked={model.step.flash} />}
        onLeaveMedia={() => setMediaMode(false)} onOpenDevices={() => setSheetOpen(true)}
        onTogglePause={togglePause} onSkip={() => onAction('SKIP_STEP')} onIntensity={intensity}
      />
    </Box>
  ) : null;
  // one tree shape in both modes: a different root would remount the media and restart the video
  return (
    <>
      {mediaView}
      {mediaMode ? null : <CockpitView
      model={model}
      sheet={sheet}
      routePanel={routeMode ? (
        <Suspense fallback={null}>
          {/* 20 m steps: the chart and the map need not redraw with every reading */}
          <RoutePanel meters={Math.round((snapshot.route?.meters ?? 0) / 20) * 20} ride={rideRoute} onRestart={api.restartRoute} />
        </Suspense>
      ) : null}
      onBack={onBack}
      onOpenDevices={() => setSheetOpen(true)}
      onOpenMedia={() => { setMediaOpened(true); setMediaMode(true); }}
      floating={floating}
      onTogglePause={togglePause}
      onPrevious={() => onAction('PREVIOUS_STEP')}
      onSkip={() => onAction('SKIP_STEP')}
      onIntensity={intensity}
      onAbort={onAbort}
      onMode={api.setMode}
      onHrTarget={(delta) => onHrTarget(hrTarget + delta)}
      onResistance={api.setResistance}
      />}
    </>
  );
}
