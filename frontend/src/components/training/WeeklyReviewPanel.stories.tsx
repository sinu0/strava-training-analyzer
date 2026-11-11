import { weeklyReview, weeklyReviewMissing } from '@/storybook/fixtures/training';
import { withQueryState } from '@/storybook/queryStates';

import WeeklyReviewPanel from './WeeklyReviewPanel';

import type { Meta, StoryObj } from '@storybook/react-vite';

const key = ['v2', 'training', 'weekly-review', undefined];

/**
 * Last week's review: completed vs planned sessions, activities, minutes, average RPE, reasons and
 * a recommendation. Used on the plan page (`features/plan/PlanPage.tsx`, tab "review").
 *
 * No props: `useWeeklyReview()` (query key `['v2', 'training', 'weekly-review', undefined]`).
 * Missing minutes/RPE show the "no data" text, never 0 — keep it that way.
 */
const meta = {
  title: 'Components/training/WeeklyReviewPanel',
  component: WeeklyReviewPanel,
  parameters: { queryData: [[key, weeklyReview]] },
} satisfies Meta<typeof WeeklyReviewPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
/** No minutes, no RPE, no reasons. */
export const MissingData: Story = { parameters: { queryData: [[key, weeklyReviewMissing]] } };
/** Request in flight. */
// a11y todo: aria-progressbar-name — LoadingState's LinearProgress has no accessible name (@/ui defect)
export const Loading: Story = { parameters: { queryData: [], a11y: { test: 'todo' } }, decorators: [withQueryState(key, 'loading')] };

/** Backend unavailable: error with retry. */
export const LoadError: Story = { parameters: { queryData: [] }, decorators: [withQueryState(key, 'error')] };
