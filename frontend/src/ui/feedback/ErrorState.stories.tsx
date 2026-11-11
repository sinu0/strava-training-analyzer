import ErrorState from './ErrorState';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Shared error alert with an optional retry (e.g. `components/training/WeeklyReviewPanel`,
 * `components/segments/ActivitySegmentsPanel`). Title and retry label default to the i18n
 * `common.error` / `common.retry` texts — switch the language in the toolbar.
 *
 * - Do: pass `onRetry` whenever the failed request can simply be repeated (query `refetch`).
 * - Do: write `message` for the user (what failed), not a stack trace.
 * - Don't: use it for "no data" — that is `EmptyState`.
 * - Don't: show it next to stale numbers without saying they are stale.
 */
const meta = {
  title: 'UI/ErrorState',
  component: ErrorState,
  args: { message: 'Could not load your weekly review (HTTP 503).' },
  argTypes: { onRetry: { action: 'retry' } },
} satisfies Meta<typeof ErrorState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithRetry: Story = { args: { onRetry: () => undefined } };

export const CustomTitleAndRetryLabel: Story = {
  args: { title: 'Strava sync failed', message: 'Rate limit reached. Try again in 15 minutes.', retryLabel: 'Sync again', onRetry: () => undefined },
};
