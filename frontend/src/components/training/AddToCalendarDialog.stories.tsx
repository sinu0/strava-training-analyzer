import { fn } from 'storybook/test';

import { sweetSpotTemplate } from '@/storybook/fixtures/training';

import AddToCalendarDialog from './AddToCalendarDialog';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Schedules a workout template on a date, optionally scaled to a target duration (proportional or
 * intervals only), with a live preview of the scaled power profile. Opened from `WorkoutDetailDialog`.
 *
 * Props: `template` (`null` renders nothing), `open`, `onClose`. Do keep scaling a pure function of the
 * steps; don't convert to absolute watts — steps stay in % FTP.
 */
const meta = {
  title: 'Components/training/AddToCalendarDialog',
  component: AddToCalendarDialog,
  args: { template: sweetSpotTemplate, open: true, onClose: fn() },
} satisfies Meta<typeof AddToCalendarDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
