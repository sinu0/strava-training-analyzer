import { apiResponds } from '@/storybook/api';
import { calendarDays, currentMonthRange } from '@/storybook/fixtures/training';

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

export const Default: Story = {};

/** Nothing planned this month: grid only, the projection chart is hidden. */
export const Empty: Story = { parameters: { queryData: [[['training-calendar', from, to], []]] } };

/** Request in flight (nothing seeded). */
export const Loading: Story = {
  parameters: { queryData: [] },
};

/** Request failed: the grid still renders, without days or projection. */
export const LoadError: Story = { parameters: { queryData: [] }, beforeEach: apiResponds('error') };
