import { workoutExecution } from '@/storybook/fixtures/workout';

import IntervalList from './IntervalList';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Plan of the workout in the cockpit side column: every step with duration and target, done steps
 * dimmed, the current one highlighted, skipped/repeated ones marked.
 *
 * Data: pure props — `execution.stepsSnapshot` and progress from `useWorkoutExecution`
 * (`GET /v2/workouts/executions/{id}`, cached in IndexedDB).
 * Built from `@/ui` `Widget`, `StatusPill` and zone colours from `useTokens()`.
 *
 * Do: keep zone colours from tokens. Don't: recompute steps from the template — the snapshot is immutable.
 */
const meta = {
  title: 'Features/workout/cockpit/IntervalList',
  component: IntervalList,
  // a11y todo (component defect): scrollable-region-focusable — IntervalList's scrolling <ol> (maxHeight + overflowY) is not keyboard-focusable.
  parameters: { a11y: { test: 'todo' } },
  args: { execution: workoutExecution },
} satisfies Meta<typeof IntervalList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const InProgress: Story = {};

export const WithSkippedStep: Story = {
  args: { execution: { ...workoutExecution, currentStepIndex: 3, skippedStepIndexes: [2] } },
};
