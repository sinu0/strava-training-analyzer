import { pendingApi } from '@/storybook/fixtures/pendingApi';
import { emptyWeightOverview, weightQueries } from '@/storybook/fixtures/weightScreens';

import WeightPage from './WeightPage';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Weight (`/weight`, from More): overview cards (current weight, weekly change, goal, calorie
 * need adjusted by training load), weight chart, history table, plus add-weight and goal dialogs.
 *
 * Data: `useWeightOverview` → `GET /weight` (key `['weightOverview']`); mutations `useAddWeight`
 * (`POST /weight`), `useSetWeightGoal` (`POST /weight/goal`), `useDeleteWeightGoal`.
 * Built from `@/ui` `Page`, `Widget`, `SkeletonCard`, `ErrorState` and `components/weight/*`
 * (`WeightOverviewCards`, `WeightChart`, `WeightHistoryTable`, `AddWeightDialog`, `WeightGoalDialog`).
 *
 * Do: show calorie advice only with its confidence pill. Don't: hide the add button when history is empty.
 */
const meta = {
  title: 'Screens/WeightPage',
  component: WeightPage,
  // a11y todo (component defect): heading-order — card `subtitle*` Typography render as <h6>; WeightOverviewCards:
  // button-name + aria-prohibited-attr — the delete-goal IconButton has no name, its label sits on the Tooltip <span>;
  // aria-progressbar-name — goal LinearProgress unnamed; scrollable-region-focusable — history table scroller not focusable; Loading: unnamed skeleton progressbar.
  parameters: { a11y: { test: 'todo' }, layout: 'fullscreen', route: '/weight', queryData: weightQueries() },
} satisfies Meta<typeof WeightPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** New user: no measurements and no goal. */
export const Empty: Story = { parameters: { queryData: weightQueries(emptyWeightOverview) } };

/** Unseeded query: skeleton cards. */
export const Loading: Story = { parameters: { queryData: [] }, beforeEach: pendingApi };
