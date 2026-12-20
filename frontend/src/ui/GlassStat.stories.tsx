import BoltIcon from '@mui/icons-material/Bolt';
import TimerOutlinedIcon from '@mui/icons-material/TimerOutlined';

import MediaBackdrop from '@/storybook/fixtures/MediaBackdrop';
import { NO_DATA, RIDE } from '@/storybook/fixtures/ui';

import GlassStat from './GlassStat';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Frosted figure tile for photography: a `lg` one in a photo's corner, `sm` ones under its caption.
 *
 * - Do: use it only over a photo or a dark scrim; its ink is always white (`tokens.media.ink`).
 * - Don't: use it on a plain card — use `Metric` there (white ink on a light card is unreadable).
 * - Don't: show a missing value as 0 — use "—" without a unit.
 */
const meta = {
  title: 'UI/GlassStat',
  component: GlassStat,
  args: { label: 'Session time', value: '90', unit: 'min', size: 'sm' },
  argTypes: { size: { control: 'inline-radio', options: ['sm', 'lg'] }, icon: { control: false } },
  decorators: [(Story) => <MediaBackdrop><Story /></MediaBackdrop>],
} satisfies Meta<typeof GlassStat>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Large: Story = { args: { size: 'lg' } };

export const WithIcon: Story = { args: { label: 'Load target', value: RIDE.tss, unit: 'TSS', icon: <BoltIcon /> } };

export const Group: Story = {
  render: () => (
    <>
      <GlassStat size="lg" label="Duration" value={RIDE.duration} unit="h" icon={<TimerOutlinedIcon />} />
      <GlassStat label="NP" value={RIDE.normalizedPowerW} unit="W" />
      <GlassStat label="TSS" value={RIDE.tss} />
      <GlassStat label="Avg HR" value={RIDE.avgHr} unit="bpm" />
    </>
  ),
};

export const MissingData: Story = { args: { label: 'Avg power', value: NO_DATA, unit: undefined } };
