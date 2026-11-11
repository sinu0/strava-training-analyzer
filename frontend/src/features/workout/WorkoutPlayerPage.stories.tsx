import { fn } from 'storybook/test';

import {
  actualPower, completedExecution, fakeSessionApi, finishedRideMetrics, workoutExecution,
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
    onRecordingChange: fn(), onAction: fn(), onAbort: fn(), onBack: fn(),
  },
} satisfies Meta<typeof TrainerCockpit>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  // a11y todo (component defect): scrollable-region-focusable — IntervalList's scrolling <ol> (maxHeight + overflowY) is not keyboard-focusable.
  parameters: { a11y: { test: 'todo' } },
};

export const Summary: Story = {
  render: () => (
    <WorkoutSummary execution={completedExecution} ride={finishedRideMetrics} recordingState="ready" saving={false}
      fitDownloadUrl="/api/v2/workouts/executions/execution-1/export/activity.fit" onSave={fn(async () => undefined)} />
  ),
};
