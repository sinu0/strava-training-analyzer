import { fn } from 'storybook/test';

import { sweetSpotTemplate, workoutTemplates } from '@/storybook/fixtures/training';

import WorkoutDetailDialog from './WorkoutDetailDialog';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Full view of a workout template: power profile, duration/TSS/RPE/IF, description, step list and
 * "add to calendar" (opens `AddToCalendarDialog`). Opened from `WorkoutLibrary`.
 *
 * Props: `template` (`null` renders nothing), `open`, `onClose`, optional `onDelete` (no delete button
 * without it). Don't add editing here — templates are edited in the workout builder.
 */
const meta = {
  title: 'Components/training/WorkoutDetailDialog',
  component: WorkoutDetailDialog,
  args: { template: sweetSpotTemplate, open: true, onClose: fn(), onDelete: fn() },
  // a11y todo: button-name — close IconButton has no aria-label; heading-order — h2 title then h6 (component defects)
  parameters: { a11y: { test: 'todo' } },
} satisfies Meta<typeof WorkoutDetailDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
/** `description: null`: the description block is omitted. */
export const WithoutDescription: Story = { args: { template: workoutTemplates[2] } };
export const ReadOnly: Story = { args: { onDelete: undefined } };
