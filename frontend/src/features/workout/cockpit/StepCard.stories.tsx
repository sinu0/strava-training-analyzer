import { sessionSnapshot, workoutExecution } from '@/storybook/fixtures/workout';

import StepCard from './StepCard';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Current step of the workout: name, remaining time with progress, target range, instructions,
 * step averages and the next step preview.
 *
 * Data: pure props — `execution` from `useWorkoutExecution` and `snapshot.metrics.step` from `useTrainerSession`.
 * Built from `@/ui` `Surface`, `Metric`, `ProgressTrack`, `StatusPill`; zone colour from `useTokens()`.
 *
 * Do: show the remaining time, not elapsed. Don't: hide the next step on phones.
 */
const meta = {
  title: 'Features/workout/cockpit/StepCard',
  component: StepCard,
  args: { execution: workoutExecution, stepMetrics: sessionSnapshot.metrics.step },
} satisfies Meta<typeof StepCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Interval: Story = {};

/** Open (lap button) step: no countdown. */
export const OpenStep: Story = {
  args: { execution: { ...workoutExecution, currentStepIndex: 5, stepElapsedMs: 95_000 } },
};
