import { Box } from '@mui/material';

import { pendingQuery } from '@/storybook/fixtures/layout';
import { matchedRide, matchedRideMissingSpeeds, matchedRideReverseSlower } from '@/storybook/fixtures/matched-rides';

import MatchedRideCard from './MatchedRideCard';

import type { Meta, StoryObj } from '@storybook/react-vite';

const ACTIVITY_ID = 'ride-6';
const key = (activityId = ACTIVITY_ID) => ['v2', 'matched-ride', 'activity', activityId];

/**
 * "Same route" card on the activity detail page: similarity, rank among the matched rides, a mini
 * speed trend and the speed difference against the previous ride, the average and the record, with a
 * link to `/matched-rides/:groupId`. Renders nothing when the route has fewer than two rides or the
 * API returns 204. Used by `features/history/ActivityDetailV2Page.tsx` (`<MatchedRideCard activityId={data.id} />`).
 *
 * Props: `activityId`. Data: `useMatchedRide` → `['v2', 'matched-ride', 'activity', id]`.
 * Do: show missing speeds as "—" (never 0). Don't: add a second chart scale — use `speedChartDomain`.
 */
const meta = {
  title: 'Components/matched-rides/MatchedRideCard',
  component: MatchedRideCard,
  args: { activityId: ACTIVITY_ID },
  // a11y todo: the mini-chart Box has aria-label without a role (aria-prohibited-attr) — every rendered card.
  parameters: { route: `/activities/${ACTIVITY_ID}`, queryData: [[key(), matchedRide]], a11y: { test: 'todo' } },
  decorators: [(Story) => <Box sx={{ maxWidth: 960 }}><Story /></Box>],
} satisfies Meta<typeof MatchedRideCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const ReverseDirectionSlower: Story = { parameters: { queryData: [[key(), matchedRideReverseSlower]] } };

/** Speeds missing for the current ride: the metrics show "—". */
export const MissingSpeeds: Story = { parameters: { queryData: [[key(), matchedRideMissingSpeeds]] } };

/** No matched route (204 → `null`): the card renders nothing. */
export const NoMatch: Story = { parameters: { queryData: [[key(), null]], a11y: { test: 'error' } } };

export const Loading: Story = {
  decorators: [pendingQuery(key())],
  // a11y todo: the global fetch indicator in AppUiContext (LinearProgress) has no accessible name (aria-progressbar-name).
  parameters: { queryData: [], a11y: { test: 'todo' } },
};

/** Unseeded query: the request fails without a backend and the card shows its retry state. */
export const LoadError: Story = {
  // a11y todo: while the request is in flight the global fetch LinearProgress (AppUiContext) has no accessible name.
  parameters: { queryData: [], a11y: { test: 'todo' } },
};
