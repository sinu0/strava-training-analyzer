import { fn } from 'storybook/test';

import { weightOverview, weightOverviewEmpty, weightOverviewSparse } from '@/storybook/fixtures/weight';

import WeightOverview from './WeightOverview';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Weight hero and status list: today's weight (display numeral), goal progress (`ProgressTrack`) and a divided
 * `StatusList` of pace and calorie figures (TDEE, deficit/surplus, target intake, training calories, model
 * confidence). Used on `pages/WeightPage.tsx`.
 *
 * Props: `overview` (`undefined` while loading), `isDeletingGoal`, `onOpenGoalDialog`, `onDeleteGoal`.
 * Missing values (`null`) show `EmptyValue`, never 0 or a coloured warning; don't compute calories here — they
 * come from the backend.
 */
const meta = {
  title: 'Components/weight/WeightOverview',
  component: WeightOverview,
  args: { overview: weightOverview, isDeletingGoal: false, onOpenGoalDialog: fn(), onDeleteGoal: fn() },
} satisfies Meta<typeof WeightOverview>;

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
