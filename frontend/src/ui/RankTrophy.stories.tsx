import { Stack } from '@mui/material';

import RankTrophy from './RankTrophy';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Gold / silver / bronze trophy for a personal top-3 effort on a segment; renders nothing for any other rank (including null).
 * Used by the segment detail efforts table and `ActivitySegmentsPanel` (through `SegmentRankTrophy`, which supplies the label).
 *
 * - Do: pass a full spoken `label` — the badge is an image with a tooltip.
 * - Don't: render it for rank 4+ — it intentionally stays silent.
 */
const meta = {
  title: 'UI/RankTrophy',
  component: RankTrophy,
  args: { rank: 1, label: 'Złoty puchar — 1. wynik w dostępnych danych' },
  argTypes: { rank: { control: 'inline-radio', options: [1, 2, 3, 4, null] } },
} satisfies Meta<typeof RankTrophy>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Podium: Story = {
  render: () => (
    <Stack direction="row" spacing={1}>
      {[1, 2, 3].map((rank) => <RankTrophy key={rank} rank={rank} label={`Puchar — ${rank}. wynik`} />)}
    </Stack>
  ),
};

/** Rank 4+ or unknown rank: nothing is rendered. */
export const NoTrophy: Story = { args: { rank: null } };
