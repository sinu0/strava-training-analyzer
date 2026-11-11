import { Stack } from '@mui/material';

import SegmentRankTrophy from './SegmentRankTrophy';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Gold / silver / bronze trophy badge for a personal top-3 effort on a segment; renders nothing
 * for any other rank (including null). Used in `ActivitySegmentsPanel` rows and
 * `features/segments/SegmentDetailPage.tsx`.
 *
 * Props: `rank` (1–3 shows a badge with a tooltip and an accessible label).
 *
 * Do: take podium colours from `tokens.podium`. Don't: render it for rank 4+ — it intentionally
 * stays silent.
 */
const meta = {
  title: 'Components/segments/SegmentRankTrophy',
  component: SegmentRankTrophy,
  args: { rank: 1 },
  argTypes: { rank: { control: 'inline-radio', options: [1, 2, 3, 4, null] } },
} satisfies Meta<typeof SegmentRankTrophy>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Podium: Story = {
  render: () => (
    <Stack direction="row" spacing={1}>
      {[1, 2, 3].map((rank) => <SegmentRankTrophy key={rank} rank={rank} />)}
    </Stack>
  ),
};

/** Rank 4+ or unknown rank: nothing is rendered. */
export const NoTrophy: Story = { args: { rank: null } };
