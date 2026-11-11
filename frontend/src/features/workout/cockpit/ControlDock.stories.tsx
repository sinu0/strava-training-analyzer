import { fn } from 'storybook/test';

import ControlDock from './ControlDock';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Bottom control dock of the trainer cockpit: previous / pause-resume / skip (or "lap" on open steps),
 * intensity −/+ with the current adjustment, and abort.
 *
 * Data: pure props — the cockpit passes `execution` state and routes the callbacks to
 * `useWorkoutExecution.sendAction` (`POST /v2/workouts/executions/{id}/events`, queued offline).
 * Built from `@/ui` `RoundAction`, `StatusPill` and MUI `Button`/`Tooltip`.
 *
 * Do: keep touch targets ≥ 48 px (it is used mid-ride). Don't: add actions without a keyboard shortcut in `TrainerCockpit`.
 */
const meta = {
  title: 'Features/workout/cockpit/ControlDock',
  component: ControlDock,
  args: {
    paused: false, lapStep: false, intensityPct: 0,
    onTogglePause: fn(), onPrevious: fn(), onSkip: fn(), onIntensity: fn(), onAbort: fn(),
  },
} satisfies Meta<typeof ControlDock>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Running: Story = {};

export const PausedWithReducedIntensity: Story = { args: { paused: true, intensityPct: -5 } };

/** Open step (no duration): skip becomes "lap". */
export const LapStep: Story = { args: { lapStep: true } };
