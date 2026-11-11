import { trainingState } from '@/storybook/fixtures/fitness';
import { emptyToday, todayQueries } from '@/storybook/fixtures/today';
import { readinessGood, readinessNoScore, todayAfterBreak, todayScreenQueries, todayWithWorkout } from '@/storybook/fixtures/todayScreens';

import TodayPage from './TodayPage';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Today `/` — one axis: date eyebrow, title and a one-line verdict (readiness, or „9 tygodni przerwy —
 * zacznij spokojnie” when the last ride is ≥ 2 weeks old), then the hero (`ReadinessGauge` + the day's
 * recommendation with its `PowerProfileThumb` and „Uruchom na trenażerze” when a workout is planned today),
 * the morning check-in and training state beside it, then the user's editable widget dashboard.
 *
 * Data: `useToday` → `GET /v2/today` (`['v2','today']`), `useUiPreferences` → `GET /v2/ui-preferences`
 * (`['v2','ui-preferences']`, saved with `PUT`), `useReadiness` → `GET /analytics/readiness` (`['readiness']`,
 * gauge + MorningCheckInCard), `useLatestTrainingState` → `GET /v2/fitness/state/latest` (TrainingStateCard),
 * `useNextWorkoutProfile` → `GET /v2/workouts/scheduled/{id}` (`['scheduled-workout', id]`, steps of the next workout).
 * Built from `@/ui` `Page`, `Surface`, `ReadinessGauge`, `PowerProfileThumb`, `StatusPill`, `LoadingState`,
 * `ErrorState`; `TodayHero`, `components/dashboard/EditableDashboard` rendering each `TodayWidget`;
 * `features/checkin/MorningCheckInCard`, `features/fitness/TrainingStateCard`, `components/PwaCapabilityBanner`.
 *
 * Do: keep missing data calm (dash, „Brak oceny”) and derive the break from data already loaded.
 * Don't: block the page on readiness, the check-in or training state; don't add warning blocks for gaps.
 */
const meta = {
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
  parameters: { queryData: [...todayQueries(emptyToday), [['v2', 'fitness', 'state', 'latest'], null]] },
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

export const Loading: Story = { parameters: { queryData: [] } };
