import AirRoundedIcon from '@mui/icons-material/AirRounded';
import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import SpaRoundedIcon from '@mui/icons-material/SpaRounded';
import ViewStreamRoundedIcon from '@mui/icons-material/ViewStreamRounded';
import { Box } from '@mui/material';
import { useState } from 'react';

import ChoiceList from './ChoiceList';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Vertical single-choice list with an icon, a label and a count per row (Plan library "Typ treningu"). Each row is a
 * toggle button (`aria-pressed`); on phones the list scrolls sideways.
 *
 * Do: use it for a short category filter beside a list. Don't: use it for navigation between pages (`IconRail`).
 */
const meta = {
  title: 'UI/ChoiceList',
  component: ChoiceList,
  args: {
    ariaLabel: 'Typ treningu',
    value: '',
    onChange: () => undefined,
    items: [
      { value: '', label: 'Wszystkie', count: 123, icon: <ViewStreamRoundedIcon /> },
      { value: 'RECOVERY', label: 'Regeneracja', count: 12, icon: <SpaRoundedIcon /> },
      { value: 'ENDURANCE', label: 'Wytrzymałość', count: 28, icon: <AirRoundedIcon /> },
      { value: 'SWEET_SPOT', label: 'Sweet Spot', count: 18, icon: <BoltRoundedIcon /> },
    ],
  },
  decorators: [(Story) => <Box sx={{ maxWidth: 220 }}><Story /></Box>],
} satisfies Meta<typeof ChoiceList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: function Render(args) {
    const [value, setValue] = useState(args.value);
    return <ChoiceList {...args} value={value} onChange={setValue} />;
  },
};
export const WithoutCounts: Story = { args: { items: [{ value: 'a', label: 'Dzień' }, { value: 'b', label: 'Tydzień' }], value: 'b' } };
