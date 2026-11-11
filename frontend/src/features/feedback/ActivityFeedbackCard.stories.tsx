import { feedbackQueryKeys } from '@/features/feedback/useFeedback';
import { activityFeedback } from '@/storybook/fixtures/feedback';

import ActivityFeedbackCard from './ActivityFeedbackCard';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Session RPE of one activity on its detail page: RPE, legs, session load (RPE × minutes), source and
 * note as pills; "Edit" / "Rate" swaps in `FeedbackForm`.
 *
 * Data: `useActivityFeedback(id)` → `GET /v2/activities/{id}/feedback` (key `['v2','activity-feedback',id]`),
 * `useSaveFeedback` → `PUT /v2/activities/{id}/feedback`.
 * Built from `@/ui` `Widget`, `StatusPill` + `FeedbackForm`.
 *
 * Do: keep RPE as the primary pill. Don't: block the page here — the blocking flow is `RpeRequiredDialog`.
 */
const meta = {
  title: 'Features/feedback/ActivityFeedbackCard',
  component: ActivityFeedbackCard,
  args: { activityId: 'demo-ride-1' },
  parameters: { queryData: [[feedbackQueryKeys.activity('demo-ride-1'), activityFeedback]] },
} satisfies Meta<typeof ActivityFeedbackCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Rated: Story = {};

export const FromPlayer: Story = {
  parameters: { queryData: [[feedbackQueryKeys.activity('demo-ride-1'), { ...activityFeedback, source: 'WORKOUT_PLAYER', note: undefined }]] },
};

/** No rating yet (204): shows the "rate" action. */
export const Missing: Story = {
  parameters: { queryData: [[feedbackQueryKeys.activity('demo-ride-1'), null]] },
};
