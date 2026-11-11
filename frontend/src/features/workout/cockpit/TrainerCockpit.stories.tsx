import { fn } from 'storybook/test';

import {
  actualPower, belowTargetSnapshot, fakeSessionApi, noDevicesSnapshot, pausedExecution, workoutExecution,
} from '@/storybook/fixtures/workout';

import TrainerCockpit from './TrainerCockpit';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Full trainer HUD of the workout player: header (back, device bar, offline/saving/wake-lock pills),
 * live numbers + cue + current step, session stats + interval list, control mode, training profile
 * chart and the control dock. Keyboard: space pause, ↑/↓ intensity, ←/→ previous/skip.
 *
 * Data: props only — `execution` from `useWorkoutExecution` (`/v2/workouts/executions/*`, IndexedDB
 * offline queue) and `api` from `useTrainerSession` (Web Bluetooth / simulation). Stories use a static
 * fake `TrainerSessionApi` (`fakeSessionApi` in `@/storybook/fixtures/workout`), no Bluetooth.
 * Built from the cockpit parts (`LiveMetricCluster`, `CuePill`, `StepCard`, `SessionStats`, `IntervalList`,
 * `ControlModeSwitch`, `ControlDock`, `DeviceBar`, `DeviceSheet`), `@/ui` `Widget`, `StatusPill` and
 * `@/components/training/WorkoutPowerChart`.
 *
 * Do: use `layout: 'fullscreen'` — it fills the viewport. Don't: add page chrome (no app bar in the player).
 */
const meta = {
  title: 'Features/workout/cockpit/TrainerCockpit',
  component: TrainerCockpit,
  // a11y todo (component defect): scrollable-region-focusable — IntervalList's scrolling <ol> (maxHeight + overflowY) is not keyboard-focusable.
  parameters: { layout: 'fullscreen', a11y: { test: 'todo' } },
  args: {
    execution: workoutExecution, api: fakeSessionApi(), online: true, saving: false, wakeMode: 'ACTIVE',
    actualPower, recording: true, recordingLocked: false,
    onRecordingChange: fn(), onAction: fn(), onAbort: fn(), onBack: fn(),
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
