import WbSunnyOutlinedIcon from '@mui/icons-material/WbSunnyOutlined';
import { Stack } from '@mui/material';

import HourTile from './HourTile';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * One hour of a forecast strip: time, weather icon, temperature. The weather studio adds the riding score as a small
 * bar and the wind as a caption; `selected` frames the recommended window in the accent.
 *
 * - Do: put the full reading in `ariaLabel` ("10:00, ocena 82, 15°, wiatr 10 km/h") — the tile is one image to assistive tech.
 * - Don't: colour the bar by score band; the accent marks only the best window.
 */
const meta = {
  title: 'UI/HourTile',
  component: HourTile,
  args: { hour: '10:00', icon: <WbSunnyOutlinedIcon />, value: '15°', ariaLabel: '10:00, słonecznie, 15°' },
} satisfies Meta<typeof HourTile>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Selected: Story = { args: { selected: true } };

/** Weather studio strip: score bar + wind caption, the best window selected. */
export const WithScore: Story = {
  render: (args) => (
    <Stack direction="row" spacing={0.5}>
      {[['09', 62, 8], ['10', 84, 9], ['11', 88, 10], ['12', 71, 14]].map(([hour, score, wind]) => (
        <HourTile key={hour} {...args} hour={String(hour)} score={Number(score)} caption={`${wind} km/h`} selected={hour === '10' || hour === '11'}
          ariaLabel={`${hour}:00, ocena ${score}, wiatr ${wind} km/h`} />
      ))}
    </Stack>
  ),
};
