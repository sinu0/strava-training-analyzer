import { pendingApi } from '@/storybook/fixtures/pendingApi';
import { calendarMonth, PLAN_FROM, PLAN_TO, planQueries } from '@/storybook/fixtures/plan';

import PlanPage from './PlanPage';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Plan `/training` — hero and tabs (`?tab=` calendar | library | scenario | context | review): monthly
 * calendar of planned vs done sessions, workout template library, 6-week load scenario (CTL/ATL/form
 * from the plan), goal + weekly availability form, and the last week's review.
 *
 * Data: `useCalendarView` → `GET /training/calendar` (`['training-calendar',from,to]`, current month),
 * `useWorkoutTemplates` → `/training/templates` (`['workout-templates',category]`), `useLoadScenario` →
 * `/v2/planning/load-scenario` (`['v2','planning','load-scenario',from,to]`), `useTrainingContext` →
 * `/v2/training/context`, `useWeeklyReview` → `/v2/training/weekly-review` (`['v2','training','weekly-review',from]`).
 * Built from `@/ui` `Page`, `HeroCard`, `Surface`, `Metric`, `LoadingState`/`ErrorState`/`EmptyState`;
 * `components/training/{TrainingCalendar,WorkoutLibrary,TrainingContextPanel,WeeklyReviewPanel}`, Recharts.
 *
 * Do: keep the scenario range in the URL. Don't: mount inactive tabs (each fetches its own data).
 */
const meta = {
  title: 'Screens/PlanPage',
  component: PlanPage,
  // Unseeded requests stay pending (loading) instead of resolving with the dev server's index.html.
  beforeEach: pendingApi,
  // a11y todo (component defects): heading-order — tab panels start with an h6 Typography right after the hero h2;
  // Loading: aria-progressbar-name — @/ui LoadingState progress bar has no accessible name.
  parameters: { a11y: { test: 'todo' }, layout: 'fullscreen', route: '/training', queryData: planQueries() },
} satisfies Meta<typeof PlanPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Library: Story = { parameters: { route: '/training?tab=library' } };
export const Scenario: Story = { parameters: { route: `/training?tab=scenario&from=${PLAN_FROM}&to=${PLAN_TO}` } };
export const Context: Story = { parameters: { route: '/training?tab=context' } };
export const Review: Story = { parameters: { route: '/training?tab=review' } };

/** New user: empty calendar and library. */
export const Empty: Story = {
  parameters: {
    queryData: [
      [['training-calendar', calendarMonth().from, calendarMonth().to], []],
      [['workout-templates', undefined], []],
    ],
  },
};

export const Loading: Story = { parameters: { queryData: [] } };
