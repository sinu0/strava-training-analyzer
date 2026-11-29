import { expect } from 'storybook/test';

import { forecast, trainingState } from '@/storybook/fixtures/fitness';
import { emptyToday, todayQueries } from '@/storybook/fixtures/today';
import { readinessGood, readinessNoScore, todayAfterBreak, todayScreenQueries, todayWithWorkout } from '@/storybook/fixtures/todayScreens';

import TodayPage from './TodayPage';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Today `/` — the adapter of `TodayView` (`Reference/Screens/Today` is the template): `buildTodayModel` maps the hooks
 * onto fixed sections with stable ids (header, readiness, recommendation, check-in, state band, last ride, list, load,
 * next workout, weather), each rendered only when its data is there.
 *
 * Data: `useToday` → `GET /v2/today` (`['v2','today']`, the only call that blocks the page), `useReadiness` →
 * `GET /analytics/readiness` (gauge + `MorningCheckInCard`), `useLatestTrainingState` → `GET /v2/fitness/state/latest`,
 * `useForecast` → `GET /v2/fitness/forecast` (forecast panel, or a list row when untrusted),
 * `useWeeklySummaries(8)` → `GET /analytics/weekly` (state band), `useNextWorkoutProfile` →
 * `GET /v2/workouts/scheduled/{id}`, `useWeatherLocations` + `useWeatherGradient` → `/weather/locations`, `/weather/gradient`.
 *
 * Do: keep missing data calm (dash, „Brak oceny”) and derive the break from data already loaded.
 * Don't: block the page on readiness, the check-in, training state or weather; don't add warning blocks or equal cards.
 */
const meta = {
  title: 'Screens/TodayPage',
  component: TodayPage,
  // Unseeded requests stay pending (loading) instead of resolving with the dev server's index.html.
  parameters: {
    layout: 'fullscreen',
    queryData: [...todayQueries(), [['v2', 'fitness', 'state', 'latest'], trainingState], [['v2', 'fitness', 'forecast'], forecast]],
  },
} satisfies Meta<typeof TodayPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Workout planned today: readiness 78%, power profile and the trainer action. */
export const WorkoutToday: Story = {
  parameters: { queryData: [...todayScreenQueries(todayWithWorkout, readinessGood), [['v2', 'fitness', 'forecast'], forecast]] },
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

/** The sections carry stable ids for later customisation. */
export const Sections: Story = {
  ...WorkoutToday,
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-section="recommendation"]')).not.toBeNull();
    await expect(canvasElement.querySelector('[data-section="last-ride"]')).not.toBeNull();
    await expect(canvasElement.querySelector('[data-section="forecast"]')).not.toBeNull();
  },
};

export const Loading: Story = { parameters: { queryData: [] } };
