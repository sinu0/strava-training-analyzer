import { calendarDays, currentMonthRange } from '@/storybook/fixtures/training';
import { withQueryState } from '@/storybook/queryStates';

import TrainingCalendar from './TrainingCalendar';

import type { Meta, StoryObj } from '@storybook/react-vite';

const { from, to } = currentMonthRange();

/**
 * Month calendar of planned workouts and rides, with the CTL/ATL/TSB projection chart
 * (`TrainingProjectionChart`) above it. Clicking a day (`CalendarDayCell`) opens `CalendarDayDialog`;
 * the cell and the chart are internal parts covered by this story. Used on the plan page
 * (`features/plan/PlanPage.tsx`, tab "calendar").
 *
 * No props: data comes from `useCalendarView(from, to)` for the visible month (query key
 * `['training-calendar', from, to]`). Do keep day status colours in theme tokens; don't fetch per cell.
 */
const meta = {
  title: 'Components/training/TrainingCalendar',
  component: TrainingCalendar,
  parameters: { queryData: [[['training-calendar', from, to], calendarDays]] },
} satisfies Meta<typeof TrainingCalendar>;

export default meta;
type Story = StoryObj<typeof meta>;

// a11y todo: heading-order — projection chart title (h6) without a preceding heading level (component defect)
export const Default: Story = { parameters: { a11y: { test: 'todo' } } };

/** Nothing planned this month: grid only, the projection chart is hidden. */
export const Empty: Story = { parameters: { queryData: [[['training-calendar', from, to], []]] } };

/** Request in flight (nothing seeded). */
// a11y todo: aria-progressbar-name — LoadingState's LinearProgress has no accessible name (@/ui defect)
export const Loading: Story = {
  parameters: { queryData: [], a11y: { test: 'todo' } },
  decorators: [withQueryState(['training-calendar', from, to], 'loading')],
};

/** Request failed: the grid still renders, without days or projection. */
export const LoadError: Story = { parameters: { queryData: [] }, decorators: [withQueryState(['training-calendar', from, to], 'error')] };
