import { expect, userEvent } from 'storybook/test';

import { trainingState } from '@/storybook/fixtures/fitness';
import { emptyToday, todayQueries } from '@/storybook/fixtures/today';
import { readinessGood, readinessNoScore, todayAfterBreak, todayScreenQueries, todayWithWorkout } from '@/storybook/fixtures/todayScreens';

import TodayPage from './TodayPage';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Today `/` — one axis: date eyebrow, display title and a one-line verdict (readiness, or „9 tygodni przerwy —
 * zacznij spokojnie” when the last ride is ≥ 2 weeks old) above the hero (`ReadinessGauge` + the day's
 * recommendation, its `PowerProfileThumb` and the one primary action), the morning check-in on the right, the
 * training state band (heading, four signals, state pill, 8-week load `ProfileBand`), then the user's dashboard:
 * the last ride as a section and every other widget as a row of one `StatusList` (reasons, recovery, load,
 * next workout, weather). The pencil switches to the sortable edit grid; order, add/remove and titles persist.
 *
 * Data: `useToday` → `GET /v2/today` (`['v2','today']`), `useUiPreferences` → `GET /v2/ui-preferences`
 * (`['v2','ui-preferences']`, saved with `PUT`), `useReadiness` → `GET /analytics/readiness` (`['readiness']`,
 * gauge + MorningCheckInCard), `useLatestTrainingState` → `GET /v2/fitness/state/latest` and
 * `useWeeklySummaries(8)` → `GET /analytics/weekly` (TodayTrainingState),
 * `useNextWorkoutProfile` → `GET /v2/workouts/scheduled/{id}` (`['scheduled-workout', id]`, steps of the next workout).
 * Built from `@/ui` `Page`, `PageHeader`, `WidgetGrid`, `ReadinessGauge`, `PowerProfileThumb`, `ProfileBand`,
 * `Metric`, `StatusList`, `StatusPill`, `LoadingState`, `ErrorState`; `TodayHero`, `TodayTrainingState`,
 * `components/dashboard/EditableDashboard` (`renderView`) with each `TodayWidget`;
 * `features/checkin/MorningCheckInCard`, `components/PwaCapabilityBanner`.
 *
 * Do: keep missing data calm (dash, „Brak oceny”) and derive the break from data already loaded.
 * Don't: block the page on readiness, the check-in or training state; don't add warning blocks or equal cards.
 */const meta = {
  title: 'Screens/TodayPage',
  component: TodayPage,
  // Unseeded requests stay pending (loading) instead of resolving with the dev server's index.html.
  parameters: {
    layout: 'fullscreen',
    queryData: [...todayQueries(), [['v2', 'fitness', 'state', 'latest'], trainingState]],
  },
} satisfies Meta<typeof TodayPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Workout planned today: readiness 78%, power profile and the trainer action. */
export const WorkoutToday: Story = {
  parameters: { queryData: todayScreenQueries(todayWithWorkout, readinessGood) },
};

/** Last ride nine weeks ago: the verdict names the break instead of a row of missing scores. */
export const AfterBreak: Story = {
  parameters: { queryData: todayScreenQueries(todayAfterBreak, readinessNoScore, null) },
};

/** New user: no rides, no load history, no plan — the hero asks for goal and availability. */
export const Empty: Story = {
  parameters: { queryData: todayScreenQueries(emptyToday, readinessNoScore, null) },
};

export const Phone: Story = {
  ...WorkoutToday,
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};

export const PhoneAfterBreak: Story = {
  ...AfterBreak,
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};

export const Light: Story = { ...WorkoutToday, globals: { theme: 'light' } };

/** Customising: the pencil switches the one-axis view to the sortable grid (order, size, title, add/remove). */
export const Editing: Story = {
  ...WorkoutToday,
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole('button', { name: /Edytuj układ|Edit layout/ }));
    await expect(canvas.getByRole('button', { name: /Zapisz układ|Save layout/ })).toBeInTheDocument();
  },
};

export const Loading: Story = { parameters: { queryData: [] } };
