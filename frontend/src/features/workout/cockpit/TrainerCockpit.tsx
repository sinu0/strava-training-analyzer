import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ShowChartIcon from '@mui/icons-material/ShowChart';
import WifiOffIcon from '@mui/icons-material/WifiOff';
import { Alert, Box, Button, IconButton, Stack, Typography } from '@mui/material';
import { useEffect, useMemo, useState } from 'react';

import WorkoutPowerChart, { type ActualPowerPoint } from '@/components/training/WorkoutPowerChart';
import { getAppThemeTokens } from '@/theme/theme';
import type { WorkoutExecution } from '@/types/training';
import { StatusPill } from '@/ui';

import { SHORT_LANDSCAPE } from './BigReadout';
import ControlDock from './ControlDock';
import ControlModeSwitch from './ControlModeSwitch';
import CuePill, { useSustainedCue } from './CuePill';
import { computeCue } from './cues';
import DeviceBar from './DeviceBar';
import DeviceSheet from './DeviceSheet';
import IntervalList from './IntervalList';
import LiveMetricCluster from './LiveMetricCluster';
import { cockpitMessages } from './messages';
import SessionStats from './SessionStats';
import StepCard from './StepCard';
import { totalWorkoutDurationMs } from '../workoutRunner';

import type { TrainerSessionApi } from '../devices/useTrainerSession';
import type { WakeMode, WorkoutAction } from '../useWorkoutExecution';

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
  onAction(type: WorkoutAction, delta?: number): void;
  onAbort(): void;
  onBack(): void;
}

function isTyping(target: EventTarget | null) {
  return target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
}

/** Fullscreen trainer HUD read from 1–2 m: live numbers, current step, plan, profile and controls. */
export default function TrainerCockpit({
  execution, api, online, saving, wakeMode, actualPower, recording, recordingLocked, recordingDegraded = false, onRecordingChange, onAction, onAbort, onBack,
}: TrainerCockpitProps) {
  const t = cockpitMessages.useT();
  const [sheetOpen, setSheetOpen] = useState(false);
  const { snapshot } = api;
  const step = execution.stepsSnapshot[execution.currentStepIndex];
  const paused = execution.status === 'PAUSED';
  const lapStep = step?.durationSec == null || step.durationType === 'LAP_BUTTON' || step.durationType === 'OPEN';
  const trainer = snapshot.devices.trainer;
  const ergActive = snapshot.mode === 'erg' && trainer?.state === 'CONNECTED' && trainer.capabilities.erg && snapshot.target != null;
  const nowMs = Date.now();
  const cue = useSustainedCue(computeCue({
    ergActive, compliance: snapshot.compliance, target: snapshot.target,
    powerWatts: snapshot.live.powerWatts, cadenceRpm: snapshot.live.cadenceRpm, step,
  }), nowMs);
  const totalMs = useMemo(() => totalWorkoutDurationMs(execution.stepsSnapshot), [execution.stepsSnapshot]);
  const noDevices = !snapshot.devices.trainer && !snapshot.devices.heartRate;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (isTyping(event.target) || sheetOpen) return;
      if (event.key === ' ') { event.preventDefault(); onAction(paused ? 'RESUME' : 'PAUSE'); }
      else if (event.key === 'ArrowUp') { event.preventDefault(); onAction('INTENSITY', 1); }
      else if (event.key === 'ArrowDown') { event.preventDefault(); onAction('INTENSITY', -1); }
      else if (event.key === 'ArrowRight') onAction('SKIP_STEP');
      else if (event.key === 'ArrowLeft') onAction('PREVIOUS_STEP');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onAction, paused, sheetOpen]);

  return (
    // Fixed-height frame: header on top, the body scrolls, the dock sits below it — the dock never covers content.
    <Box sx={{ height: '100dvh', overflow: 'hidden', bgcolor: 'background.default', px: { xs: 2, sm: 3 }, pt: { xs: 1, sm: 1.5 }, display: 'flex', flexDirection: 'column' }}>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        spacing={1}
        sx={{ flexShrink: 0, justifyContent: 'space-between', alignItems: { md: 'center' }, pb: 1.5, borderBottom: 1, borderColor: 'divider', [SHORT_LANDSCAPE]: { flexDirection: 'row', alignItems: 'center', pb: 1 } }}
      >
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minWidth: 0 }}>
          <IconButton aria-label={t('trainerCockpit.back')} onClick={onBack} edge="start"><ArrowBackIcon /></IconButton>
          <Typography variant="h5" component="p" noWrap sx={(theme) => ({ ...getAppThemeTokens(theme).type.display, minWidth: 0 })}>{execution.workoutNameSnapshot}</Typography>
        </Stack>
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
          <DeviceBar devices={snapshot.devices} recording={recording} onOpen={() => setSheetOpen(true)} />
          {!online ? <StatusPill size="sm" tone="warning" icon={<WifiOffIcon />} label={t('trainerCockpit.offline')} /> : null}
          {recordingDegraded ? <StatusPill size="sm" tone="warning" label={t('trainerCockpit.recordingInMemory')} /> : null}
          {saving ? <StatusPill size="sm" label={t('trainerCockpit.saving')} /> : null}
          <StatusPill
            size="sm"
            variant="outline"
            tone={wakeMode === 'ACTIVE' ? 'success' : 'neutral'}
            label={wakeMode === 'ACTIVE' ? t('trainerCockpit.wakeActive') : wakeMode === 'FALLBACK' ? t('trainerCockpit.wakeFallback') : t('trainerCockpit.wakeOff')}
            title={wakeMode === 'FALLBACK' ? t('trainerCockpit.wakeFallbackHint') : undefined}
          />
        </Stack>
      </Stack>

      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', mx: { xs: -2, sm: -3 }, px: { xs: 2, sm: 3 }, pt: 2, pb: 2, [SHORT_LANDSCAPE]: { pt: 1.5 } }}>
      {noDevices ? (
        <Alert
          severity="info"
          sx={{ mb: 2 }}
          action={<Button color="inherit" size="small" onClick={() => setSheetOpen(true)}>{t('trainerCockpit.connect')}</Button>}
        >
          {t('trainerCockpit.noDevices')}
        </Alert>
      ) : null}
      {snapshot.controlError ? <Alert severity="warning" sx={{ mb: 2 }}>{snapshot.controlError}</Alert> : null}

      <Box
        sx={{
          display: 'grid',
          gap: { xs: 2.5, md: 3 },
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(280px, 0.42fr)' },
          gridTemplateAreas: {
            xs: '"live" "step" "chart" "stats" "side"',
            md: '"live stats" "step side" "chart chart"',
          },
          alignItems: 'start',
          [SHORT_LANDSCAPE]: {
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gridTemplateAreas: '"live step" "chart chart" "stats side"',
          },
        }}
      >
        <Stack spacing={1.5} sx={{ gridArea: 'live', minWidth: 0 }}>
          <LiveMetricCluster live={snapshot.live} step={snapshot.metrics.step} session={snapshot.metrics.session} target={snapshot.target} compliance={snapshot.compliance} />
          <CuePill cue={cue} />
        </Stack>
        <Box sx={{ gridArea: 'stats', minWidth: 0, alignSelf: 'center', pl: { md: 3 }, borderLeft: { md: 1 }, borderColor: { md: 'divider' } }}>
          <SessionStats elapsedMs={execution.workoutElapsedMs} totalMs={totalMs} session={snapshot.metrics.session} />
        </Box>
        {/* Step card and trainer control share one column, so the plan beside them cannot push the control down. */}
        <Stack spacing={2.5} sx={{ gridArea: 'step', minWidth: 0 }}>
          <StepCard execution={execution} />
          <ControlModeSwitch
            mode={snapshot.mode}
            resistancePct={snapshot.resistancePct}
            trainer={trainer}
            targetWatts={snapshot.target?.watts ?? null}
            onMode={api.setMode}
            onResistance={api.setResistance}
          />
        </Stack>
        <Box sx={{ gridArea: 'side', minWidth: 0 }}>
          <IntervalList execution={execution} />
        </Box>
        <Box component="section" aria-label={t('trainerCockpit.trainingProfile')} sx={{ gridArea: 'chart', minWidth: 0 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'flex-end', color: 'text.secondary', mb: 0.5 }}>
            <ShowChartIcon fontSize="small" />
            <Typography variant="subtitle2" component="h2">{t('trainerCockpit.trainingProfile')}</Typography>
            <Typography variant="subtitle2" component="span" sx={{ color: 'text.primary', fontVariantNumeric: 'tabular-nums' }}>
              {`${Math.round((execution.workoutElapsedMs / Math.max(totalMs, 1)) * 100)}%`}
            </Typography>
          </Stack>
          <WorkoutPowerChart steps={execution.stepsSnapshot} actual={actualPower} playheadSec={execution.workoutElapsedMs / 1000} height={180} />
        </Box>
      </Box>
      </Box>

      <ControlDock
        paused={paused}
        lapStep={lapStep}
        intensityPct={execution.intensityAdjustmentPct}
        onTogglePause={() => onAction(paused ? 'RESUME' : 'PAUSE')}
        onPrevious={() => onAction('PREVIOUS_STEP')}
        onSkip={() => onAction('SKIP_STEP')}
        onIntensity={(delta) => onAction('INTENSITY', delta)}
        onAbort={onAbort}
      />

      <DeviceSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        api={api}
        recording={recording}
        recordingLocked={recordingLocked}
        onRecordingChange={onRecordingChange}
      />
    </Box>
  );
}
