import { Typography } from '@mui/material';
import { fn } from 'storybook/test';

import { Surface } from '@/ui';

import PullToRefreshPanel from './PullToRefreshPanel';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Wraps page content with a mobile pull-to-refresh gesture (touch only, hidden from `md` up).
 * Pulling past the threshold at the top of the page calls `onRefresh` and shows a spinner until
 * its promise settles. Nothing extra is visible until the user pulls — try it with touch emulation.
 *
 * Used by `HealthPage` and `WeightPage`.
 *
 * Key props: `onRefresh` (return the refetch promise), `disabled`, `children`.
 *
 * Do: return the promise so the spinner lasts as long as the refresh. Don't: nest two panels.
 */
const meta = {
  title: 'Components/common/PullToRefreshPanel',
  component: PullToRefreshPanel,
  args: {
    onRefresh: fn(() => new Promise((resolve) => setTimeout(resolve, 800))),
    disabled: false,
    children: (
      <Surface>
        <Typography variant="h6">Waga</Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>72,4 kg · średnia 7-dniowa</Typography>
      </Surface>
    ),
  },
} satisfies Meta<typeof PullToRefreshPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Gesture ignored (e.g. while a mutation is running). */
export const Disabled: Story = { args: { disabled: true } };
