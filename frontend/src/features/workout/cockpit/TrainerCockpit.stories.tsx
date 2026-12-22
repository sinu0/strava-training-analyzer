import { fn } from 'storybook/test';

import {
  actualPower, belowTargetSnapshot, connectedDevices, fakeSessionApi, noDevicesSnapshot, pausedExecution, sessionSnapshot, workoutExecution,
} from '@/storybook/fixtures/workout';

import TrainerCockpit from './TrainerCockpit';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Adapter of the fullscreen trainer cockpit read from 1–2 m: maps the execution and the trainer session onto
 * `CockpitView` (`buildCockpitModel`), owns the device sheet, the sustained cue and the keyboard
 * (space pause, ↑/↓ intensity, ←/→ previous/skip). The 1:1 template is `Reference/Screens/Player`.
 *
 * Data: props only — `execution` from `useWorkoutExecution` (`/v2/workouts/executions/*`, IndexedDB
 * offline queue) and `api` from `useTrainerSession` (Web Bluetooth / simulation). Stories use a static
 * fake `TrainerSessionApi` (`fakeSessionApi` in `@/storybook/fixtures/workout`), no Bluetooth.
 *
 * Do: use `layout: 'fullscreen'` — it fills the viewport. Don't: add page chrome (no app bar in the player).
 */
const meta = {
  title: 'Features/workout/cockpit/TrainerCockpit',
  component: TrainerCockpit,
  parameters: { layout: 'fullscreen' },
  args: {
    execution: workoutExecution, api: fakeSessionApi(), online: true, saving: false, wakeMode: 'ACTIVE',
    actualPower, recording: true, recordingLocked: false,
    onRecordingChange: fn(), autoPause: true, onAutoPauseChange: fn(), cueVolume: 0.6, onCueVolumeChange: fn(), onHrTarget: fn(), onAction: fn(), onAbort: fn(), onBack: fn(),
  },
} satisfies Meta<typeof TrainerCockpit>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ErgOnTarget: Story = {};

export const ResistanceBelowTarget: Story = { args: { api: fakeSessionApi(belowTargetSnapshot) } };

export const PausedOffline: Story = {
  args: { execution: pausedExecution, online: false, saving: true, wakeMode: 'FALLBACK', recordingDegraded: true },
};

export const NoDevices: Story = {
  args: { api: fakeSessionApi(noDevicesSnapshot), actualPower: [], recording: false, wakeMode: 'OFF' },
};

export const ControlError: Story = {
  args: { api: fakeSessionApi({ ...belowTargetSnapshot, mode: 'erg', controlError: 'Trenażer odrzucił polecenie ERG.' }) },
};

/** The last 3 s of a step: the step block blinks with the 3-2-1 beeps (steady ring when motion is reduced). */
export const StepCountdown: Story = { args: { execution: { ...workoutExecution, stepElapsedMs: 598_000 } } };

/** Route mode before a route is picked (picker, profile and map come from `RoutePanel`). */
export const RouteMode: Story = {
  args: { api: fakeSessionApi({ ...sessionSnapshot, target: null, compliance: 'unknown', mode: 'route', route: null }) },
};

/** Heart-rate mode: the target pill under power shows the pulse target, ± moves it, the ERG badge shows the controller's power. */
export const HeartRateMode: Story = {
  args: {
    api: fakeSessionApi({
      ...sessionSnapshot,
      live: { ...sessionSnapshot.live, powerWatts: 152, heartRateBpm: 133 },
      target: null,
      compliance: 'unknown',
      mode: 'hr',
      hr: { targetBpm: 132, watts: 150, outOfReach: null },
      devices: { ...connectedDevices, trainer: { ...connectedDevices.trainer, targetWatts: 150 } },
    }),
  },
};
