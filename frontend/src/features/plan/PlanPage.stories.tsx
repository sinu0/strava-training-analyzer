import { PLAN_FROM, PLAN_TO } from '@/storybook/fixtures/plan';
import { planEmptyQueries, planNoStartQueries, planRedesignQueries } from '@/storybook/fixtures/planRedesign';

import PlanPage from './PlanPage';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Plan `/training` — `SegmentedTabs` (`?tab=` calendar | library | scenario | context | review) over props-only views
 * (`PlanCalendarView`, `PlanLibraryView`, `PlanScenarioView`; models in `calendarModel`, `libraryModel`, `scenarioModel`;
 * 1:1 against the mockups in `Reference/Screens/Plan`). Calendar = week load + season, month grid with day states, the
 * week, the chosen day (mark done, `CalendarDayDialog`), the rhythm; Library = type list + band filters, search + sort,
 * session rows, the chosen session (add to plan, start on the trainer, details dialog with delete); Scenario = range
 * preset (URL) and target event, final CTL/ATL/TSB, `PmcChart`, week tiles, takeaways. Without a CTL/ATL start point
 * (long break) the scenario is simulated in the browser from zero or a typed CTL over the plans of `/training/calendar`.
 * Context and review are props-only views too (`PlanContextView`, `PlanReviewView`).
 *
 * Data: `useCalendarView` → `GET /training/calendar` (`['training-calendar',from,to]`), `useWorkoutTemplates` →
 * `/training/templates` (`['workout-templates',undefined]`, filtered in the browser), `useLoadScenario` →
 * `/v2/planning/load-scenario`, `useTrainingContext`, `useWeeklyReview`.
 *
 * Do: keep the scenario range in the URL. Don't: mount inactive tabs (each fetches its own data).
 */
const meta = {
  title: 'Screens/PlanPage',
  component: PlanPage,
  // Unseeded requests stay pending (loading) instead of resolving with the dev server's index.html.
  parameters: { layout: 'fullscreen', route: '/training', queryData: planRedesignQueries() },
} satisfies Meta<typeof PlanPage>;

export default meta;
type Story = StoryObj<typeof meta>;

const phone = { viewport: { value: 'mobile1', isRotated: false } };
const scenarioRoute = `/training?tab=scenario&from=${PLAN_FROM}&to=${PLAN_TO}`;

export const Default: Story = {};
export const CalendarMobile: Story = { globals: phone };
export const CalendarLight: Story = { globals: { theme: 'light' } };
export const Library: Story = { parameters: { route: '/training?tab=library' } };
export const LibraryMobile: Story = { parameters: { route: '/training?tab=library' }, globals: phone };
export const LibraryLight: Story = { parameters: { route: '/training?tab=library' }, globals: { theme: 'light' } };
export const Scenario: Story = { parameters: { route: scenarioRoute } };
export const ScenarioMobile: Story = { parameters: { route: scenarioRoute }, globals: phone };
/** Long break: no CTL/ATL before the range — the scenario starts from zero (or a typed CTL). */
export const ScenarioFromZero: Story = { parameters: { route: scenarioRoute, queryData: planNoStartQueries() } };
export const ScenarioFromZeroLight: Story = { parameters: { route: scenarioRoute, queryData: planNoStartQueries() }, globals: { theme: 'light' } };
export const Context: Story = { parameters: { route: '/training?tab=context' } };
export const Review: Story = { parameters: { route: '/training?tab=review' } };

/** New user: empty calendar and library. */
export const Empty: Story = { parameters: { queryData: planEmptyQueries() } };
export const EmptyLibrary: Story = { parameters: { route: '/training?tab=library', queryData: planEmptyQueries() } };

export const Loading: Story = { parameters: { queryData: [] } };
