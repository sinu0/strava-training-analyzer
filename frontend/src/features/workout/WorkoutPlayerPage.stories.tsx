import { fn } from 'storybook/test';

import {
  actualPower, completedExecution, fakeSessionApi, finishedRideMetrics, noDevicesSnapshot, pausedExecution, workoutExecution,
} from '@/storybook/fixtures/workout';

import TrainerCockpit from './cockpit/TrainerCockpit';
import WorkoutSummary from './WorkoutSummary';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Workout player `/workout/:executionId` (full screen, outside the app layout): while running it is the
 * trainer cockpit, after complete/abort the summary with RPE/notes.
 *
 * The real page (`WorkoutPlayerPage`) is not rendered here: `useWorkoutExecution` needs IndexedDB, a
 * cross-tab lock, the wake lock and `/v2/workouts/executions/*`, and `useTrainerSession` drives Web
 * Bluetooth. The stories render what the page renders — `TrainerCockpit` with a static fake
 * `TrainerSessionApi` and `WorkoutSummary` — with the same props the page passes. No query keys are used.
 * Parts: see `Features/workout/cockpit/*` and `Features/workout/WorkoutSummary`.
 *
 * Do: change the parts in `cockpit/`, not here. Don't: wire real Bluetooth into stories.
 */
const meta = {
  title: 'Screens/WorkoutPlayerPage',
  component: TrainerCockpit,
  parameters: { layout: 'fullscreen', route: '/workout/execution-1' },
  args: {
    execution: workoutExecution, api: fakeSessionApi(), online: true, saving: false, wakeMode: 'ACTIVE',
    actualPower, recording: true, recordingLocked: false,
    onRecordingChange: fn(), autoPause: true, onAutoPauseChange: fn(), cueVolume: 0.6, onCueVolumeChange: fn(), onHrTarget: fn(), onAction: fn(), onAbort: fn(), onBack: fn(),
  },
} satisfies Meta<typeof TrainerCockpit>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Riding in ERG: very large power / countdown / cadence / HR, profile with the position marker. */
export const Default: Story = {
};

/** Before pairing: numbers show a calm dash, the connect hint sits above the cockpit. */
export const NotConnected: Story = {
  args: { api: fakeSessionApi(noDevicesSnapshot), actualPower: [], recording: false, wakeMode: 'OFF' },
};

export const Paused: Story = {
  args: { execution: pausedExecution },
};

/** The same cockpit in the light theme (a bright room or daylight). */
export const Light: Story = {
  globals: { theme: 'light' },
};

/** Phone in portrait: power across the full width, cadence and HR below it. */
export const Phone: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};

/** Phone on the handlebar in landscape: numbers scale with the short screen side. */
export const PhoneLandscape: Story = {
  globals: { viewport: { value: 'mobile2', isRotated: true } },
};

/** Tablet in landscape — the typical 1–2 m setup. */
export const TabletLandscape: Story = {
  globals: { viewport: { value: 'tablet', isRotated: true } },
};

/** Finished: the summary with RPE and notes replaces the cockpit. */
export const Finished: Story = {
  render: () => (
    <WorkoutSummary execution={completedExecution} ride={finishedRideMetrics} recordingState="ready" saving={false}
      fitDownloadUrl="/api/v2/workouts/executions/execution-1/export/activity.fit" onSave={fn(async () => undefined)} />
  ),
};
