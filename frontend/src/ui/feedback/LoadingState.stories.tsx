import LoadingState from './LoadingState';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Centred spinner in an icon bubble with a status message (defaults to i18n `common.loading`). Used for
 * route-level and panel loading (e.g. the lazy routes in `App.tsx`, `components/matched-rides/MatchedRideCard`);
 * `ChartFrame` uses it for `loading`.
 *
 * - Do: say what is loading when it takes a while ("Computing power curve…").
 * - Do: prefer `SkeletonCard` when the final layout is known, so the page does not jump.
 * - Don't: show several spinners on one screen — load the section as a whole.
 */
const meta = {
  title: 'UI/LoadingState',
  component: LoadingState,
  args: {},
} satisfies Meta<typeof LoadingState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const CustomMessage: Story = { args: { message: 'Importing 23 activities from Strava…' } };
