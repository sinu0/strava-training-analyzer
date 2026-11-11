import { workoutExecution } from '@/storybook/fixtures/workout';

import StepCard from './StepCard';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Current step of the workout: display-italic name, distance-readable countdown with progress, target
 * range, instructions and the next step preview (step averages sit under the live numbers).
 *
 * Data: pure props — `execution` from `useWorkoutExecution`.
 * Built from `@/ui` `Surface` (accent), `ProgressTrack`, `StatusPill` and the feature's `BigReadout`.
 *
 * Do: show the remaining time, not elapsed. Don't: hide the next step on phones.
 */
const meta = {
  title: 'Features/workout/cockpit/StepCard',
  component: StepCard,
  args: { execution: workoutExecution },
} satisfies Meta<typeof StepCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Interval: Story = {};

/** Open (lap button) step: no countdown. */
export const OpenStep: Story = {
  args: { execution: { ...workoutExecution, currentStepIndex: 5, stepElapsedMs: 95_000 } },
};
