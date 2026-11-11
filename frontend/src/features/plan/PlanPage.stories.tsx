import { PLAN_FROM, PLAN_TO } from '@/storybook/fixtures/plan';
import { planEmptyQueries, planNoStartQueries, planRedesignQueries } from '@/storybook/fixtures/planRedesign';

import PlanPage from './PlanPage';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Plan `/training` — `SegmentedTabs` (`?tab=` calendar | library | scenario | context | review), each tab read top-down:
 * Calendar = week-load headline, month grid with one status bar per day, this week as a `StatusList`, the chosen day
 * (opens `CalendarDayDialog`) and the month's TSS `ProfileBand`; Library = type list with counts, search, tiles with
 * `PowerProfileThumb`, the chosen workout beside it (phone: tile opens `WorkoutDetailDialog`); Scenario = range in the
 * URL, verdict + final CTL/ATL/TSB, chart, week-by-week list, assumptions. Without a CTL/ATL start point (long break)
 * the scenario is simulated in the browser from zero or a typed CTL over the plans of `/training/calendar`.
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
