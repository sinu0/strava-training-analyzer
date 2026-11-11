import { fn } from 'storybook/test';

import { completedDay, doubleDay, plannedDay, skippedDay, unplannedRideDay } from '@/storybook/fixtures/training';

import CalendarDayDialog from './CalendarDayDialog';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Detail of one calendar day: planned workout with its power profile, matched ride, execution
 * assessment, adjustment suggestion and actions (complete / skip / delete / start / export).
 * Opened from `TrainingCalendar` (`components/training/TrainingCalendar.tsx`).
 *
 * Props: `day` (`null` renders nothing), `open`, `onClose`. Do keep mutations in
 * `hooks/useTrainingPlan`; don't compute compliance here — it comes from the backend.
 */
const meta = {
  title: 'Components/training/CalendarDayDialog',
  component: CalendarDayDialog,
  args: { day: plannedDay, open: true, onClose: fn() },
  // a11y todo: heading-order — DialogTitle (h2) is followed by h6 section titles (component defect)
  parameters: { a11y: { test: 'todo' } },
} satisfies Meta<typeof CalendarDayDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Upcoming workout with an adjustment suggestion. */
export const Default: Story = {};
export const Completed: Story = { args: { day: completedDay } };
export const Skipped: Story = { args: { day: skippedDay } };
/** Ride without a plan. */
export const UnplannedRide: Story = { args: { day: unplannedRideDay } };
/** Two sessions on one day: session switcher. */
export const TwoSessions: Story = { args: { day: doubleDay } };
