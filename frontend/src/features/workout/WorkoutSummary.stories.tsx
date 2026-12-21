import { fn } from 'storybook/test';

import { completedExecution, finishedRideMetrics } from '@/storybook/fixtures/workout';

import WorkoutSummary from './WorkoutSummary';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * End-of-workout screen of the player (completed or aborted): ride numbers (avg power, NP, IF, TSS,
 * HR, cadence, kJ), FIT recording status/download, then RPE, feeling and notes before saving.
 *
 * Data: props from `WorkoutPlayerPage` — `execution` (`useWorkoutExecution`), `ride` from the trainer
 * session metrics, `recordingState`/`fitDownloadUrl` from `useRideRecording`
 * (`/v2/workouts/executions/{id}/samples`, `…/export/activity.fit`); `onSave` → `PUT …/feedback`.
 * Built from `@/ui` `Panel`, `Metric` (stat) and MUI `Slider`, `ToggleButtonGroup`, `TextField`.
 *
 * Do: keep RPE optional here (the global RPE dialog asks later). Don't: lose the notes on a failed save.
 */
const meta = {
  title: 'Features/workout/WorkoutSummary',
  component: WorkoutSummary,
  parameters: { layout: 'fullscreen' },
  args: {
    execution: completedExecution, ride: finishedRideMetrics, fitDownloadUrl: '/api/v2/workouts/executions/execution-1/export/activity.fit',
    recordingState: 'ready', saving: false, onSave: fn(async () => undefined),
  },
} satisfies Meta<typeof WorkoutSummary>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Completed: Story = {};

export const Uploading: Story = { args: { recordingState: 'uploading', fitDownloadUrl: null, saving: true } };

/** Aborted without devices: no ride numbers, no recording. */
export const AbortedWithoutRide: Story = {
  args: { execution: { ...completedExecution, status: 'ABORTED', complianceStatus: 'PARTIAL' }, ride: null, recordingState: 'none', fitDownloadUrl: null },
};

/** Ramp test: the FTP it suggests, saved to the profile only with the button. */
export const RampTest: Story = {
  args: {
    execution: { ...completedExecution, workoutNameSnapshot: 'Test rampowy' },
    rampTest: { result: { bestMinuteWatts: 320, ftpWatts: 240 }, currentFtp: 230 },
  },
};

/** A free ride in heart-rate mode: time on the pulse target and the power drift between halves. */
export const HeartRateRide: Story = {
  args: {
    execution: { ...completedExecution, workoutNameSnapshot: 'Jazda swobodna' },
    hrMode: { minutes: 62, inTargetPct: 84, avgBpm: 131, firstHalfWatts: 158, secondHalfWatts: 150, driftPct: -5.1 },
  },
};
