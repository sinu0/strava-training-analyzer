import { Grid } from '@mui/material';
import { fn } from 'storybook/test';

import { weightOverview, weightOverviewEmpty, weightOverviewSparse } from '@/storybook/fixtures/weight';

import WeightOverviewCards from './WeightOverviewCards';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Three weight cards: current weight with trend, goal progress, and the calorie plan (TDEE, deficit,
 * data confidence). Used on `pages/WeightPage.tsx`. Renders `Grid` items, so the parent must be a
 * `Grid container`.
 *
 * Props: `overview` (`undefined` while loading), `isDeletingGoal`, `onOpenGoalDialog`, `onDeleteGoal`.
 * Missing values (`null`) show "no data", never 0. Do take trend/confidence colours from
 * `utils/statusColors`; don't compute calories here — they come from the backend.
 */
const meta = {
  title: 'Components/weight/WeightOverviewCards',
  component: WeightOverviewCards,
  args: { overview: weightOverview, isDeletingGoal: false, onOpenGoalDialog: fn(), onDeleteGoal: fn() },
  // a11y todo (component defects): heading-order (h6 card titles), aria-progressbar-name (goal LinearProgress unnamed),
  // aria-prohibited-attr (Tooltip puts aria-label on a plain span around the delete-goal button)
  parameters: { a11y: { test: 'todo' } },
  decorators: [(Story) => <Grid container spacing={2}><Story /></Grid>],
} satisfies Meta<typeof WeightOverviewCards>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
/** One weigh-in, no goal, no calorie estimates. */
export const MissingData: Story = { args: { overview: weightOverviewSparse } };
/** No weigh-ins yet. */
export const Empty: Story = { args: { overview: weightOverviewEmpty } };
/** Overview not loaded yet (`undefined`). */
export const Loading: Story = { args: { overview: undefined } };
export const DeletingGoal: Story = { args: { isDeletingGoal: true } };
