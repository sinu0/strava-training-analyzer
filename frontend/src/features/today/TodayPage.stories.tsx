import { trainingState } from '@/storybook/fixtures/fitness';
import { pendingApi } from '@/storybook/fixtures/pendingApi';
import { emptyToday, todayQueries } from '@/storybook/fixtures/today';

import TodayPage from './TodayPage';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Today `/` — the cockpit: data status pills, morning check-in, training state, then the user's
 * editable widget dashboard (decision hero, last ride, recovery, load, next workout, weather).
 *
 * Data: `useToday` → `GET /v2/today` (`['v2','today']`), `useUiPreferences` → `GET /v2/ui-preferences`
 * (`['v2','ui-preferences']`, saved with `PUT`), `useReadiness` → `GET /analytics/readiness` (`['readiness']`,
 * MorningCheckInCard), `useLatestTrainingState` → `GET /v2/fitness/state/latest` (TrainingStateCard).
 * Built from `@/ui` `Page`, `StatusPill`, `LoadingState`, `ErrorState`; `components/dashboard/EditableDashboard`
 * renders each `TodayWidget`; `features/checkin/MorningCheckInCard`, `features/fitness/TrainingStateCard`,
 * `components/PwaCapabilityBanner`.
 *
 * Do: add new tiles as a widget type in `TodayWidget`. Don't: block the page on the check-in or training state.
 */
const meta = {
  title: 'Screens/TodayPage',
  component: TodayPage,
  // Unseeded requests stay pending (loading) instead of resolving with the dev server's index.html.
  beforeEach: pendingApi,
  // a11y todo (component defects): heading-order — MorningCheckInCard question labels (subtitle2 → h6) and h5/h6 tile
  // bodies skip heading levels; Loading: aria-progressbar-name — @/ui LoadingState progress bar has no accessible name.
  parameters: {
    a11y: { test: 'todo' },
    layout: 'fullscreen',
    queryData: [...todayQueries(), [['v2', 'fitness', 'state', 'latest'], trainingState]],
  },
} satisfies Meta<typeof TodayPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** New user: no rides, no load history, no plan — the hero asks for goal and availability. */
export const Empty: Story = {
  parameters: { queryData: [...todayQueries(emptyToday), [['v2', 'fitness', 'state', 'latest'], null]] },
};

export const Loading: Story = { parameters: { queryData: [] } };
