import { emptyWeightOverview, weightQueries } from '@/storybook/fixtures/weightScreens';

import WeightPage from './WeightPage';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Weight (`/weight`, from More): one axis — verdict subtitle, hero (today's weight, goal progress) beside a
 * `StatusList` of pace and calories (TDEE, deficit, intake, confidence), accent weight chart and a divided list
 * of measurements, plus add-weight and goal dialogs.
 *
 * Data: `useWeightOverview` → `GET /weight` (key `['weightOverview']`); mutations `useAddWeight`
 * (`POST /weight`), `useSetWeightGoal` (`POST /weight/goal`), `useDeleteWeightGoal`.
 * Built from `@/ui` `Page`, `StatusList`, `Metric`, `ProgressTrack`, `Panel`, `TrendChart`, `SkeletonCard`, `ErrorState` via `WeightView` (`buildWeightModel`)
 * and the form dialogs `components/weight/AddWeightDialog`, `WeightGoalDialog`.
 *
 * Do: show calorie advice only with its confidence pill. Don't: hide the add button when history is empty.
 */
const meta = {
  title: 'Screens/WeightPage',
  component: WeightPage,
  parameters: { layout: 'fullscreen', route: '/weight', queryData: weightQueries() },
} satisfies Meta<typeof WeightPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** New user: no measurements and no goal. */
export const Empty: Story = { parameters: { queryData: weightQueries(emptyWeightOverview) } };

/** Unseeded query: skeleton cards. */
export const Loading: Story = { parameters: { queryData: [] } };
