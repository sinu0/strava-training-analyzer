import { feedbackQueryKeys } from '@/features/feedback/useFeedback';
import { pendingFeedback } from '@/storybook/fixtures/feedback';

import RpeRequiredDialog from './RpeRequiredDialog';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Global blocking dialog (lazy in `AppLayout`): every activity imported since RPE became required must
 * be rated; no close button, Esc and backdrop are ignored. Shows a "1 / n" counter and the ride's
 * date, duration and distance above `FeedbackForm`.
 *
 * Data: `usePendingFeedback` → `GET /v2/activity-feedback/pending` (key `['v2','activity-feedback','pending']`),
 * `useSaveFeedback` → `PUT /v2/activities/{id}/feedback`.
 * Built from MUI `Dialog`, `@/ui` `StatusPill` + `FeedbackForm`.
 *
 * Do: keep it undismissable. Don't: show more than one activity at a time.
 */
const meta = {
  title: 'Features/feedback/RpeRequiredDialog',
  component: RpeRequiredDialog,
  // a11y todo (component defect): heading-order — DialogTitle <h2> is followed by an `h6` ride name and `subtitle2` (<h6>) labels.
  parameters: { a11y: { test: 'todo' }, queryData: [[feedbackQueryKeys.pending, pendingFeedback]] },
} satisfies Meta<typeof RpeRequiredDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SeveralPending: Story = {};

export const OnePending: Story = {
  parameters: { queryData: [[feedbackQueryKeys.pending, { ...pendingFeedback, items: pendingFeedback.items?.slice(0, 1) }]] },
};

/** Nothing to rate: the dialog renders nothing. */
export const NothingPending: Story = {
  parameters: { queryData: [[feedbackQueryKeys.pending, { items: [] }]] },
};
