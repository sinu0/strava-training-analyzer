import DirectionsBikeIcon from '@mui/icons-material/DirectionsBike';
import WhatshotIcon from '@mui/icons-material/Whatshot';
import { Box } from '@mui/material';

import StorySlide, { StoryProgress } from './StorySlide';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Full-bleed slide of the weekly summary story (`features/profile/components/SummaryStoryModal`): one of the
 * `tokens.media.storyGradients`, a quiet icon, a spaced eyebrow, one big figure and a row of small ones.
 * `StoryProgress` is the segmented bar laid over the top of the slide.
 *
 * - Do: give every slide one big figure at most; put the rest in `stats`.
 * - Do: show a missing figure as "—", never as 0.
 * - Don't: use it outside a story dialog — on a page use `Panel variant="hero"`.
 */
const meta = {
  title: 'UI/StorySlide',
  component: StorySlide,
  args: {
    gradient: 0,
    icon: <DirectionsBikeIcon />,
    eyebrow: 'Your week',
    caption: '9 Dec – 15 Dec',
    value: '182 km',
    stats: [
      { label: 'Time', value: '6:40' },
      { label: 'Elevation', value: '1840 m' },
      { label: 'Activities', value: 5 },
    ],
  },
  argTypes: { gradient: { control: { type: 'range', min: 0, max: 3 } }, icon: { control: false } },
  decorators: [(Story) => <Box sx={{ position: 'relative', height: 460, maxWidth: 420, overflow: 'hidden' }}><Story /></Box>],
} satisfies Meta<typeof StorySlide>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Celebration: Story = {
  args: {
    gradient: 3, icon: <WhatshotIcon />, highlightIcon: true, eyebrow: 'Keep it up', caption: undefined, stats: undefined,
    value: '4 weeks', valueCaption: 'in a row', note: 'Four weeks in a row — a habit is forming.',
  },
};

export const NoData: Story = { args: { caption: undefined, value: '—', stats: [{ label: 'Time', value: '—' }, { label: 'Activities', value: '—' }] } };

/** The bar over the top of a slide: the second of four slides, 40 % through. */
export const WithProgress: Story = {
  render: (args) => (
    <>
      <Box sx={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 1 }}><StoryProgress total={4} current={1} progress={40} /></Box>
      <StorySlide {...args} gradient={1} />
    </>
  ),
};
