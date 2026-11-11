import BedtimeOutlinedIcon from '@mui/icons-material/BedtimeOutlined';
import FavoriteBorderIcon from '@mui/icons-material/FavoriteBorder';
import MonitorWeightOutlinedIcon from '@mui/icons-material/MonitorWeightOutlined';
import { Box } from '@mui/material';
import { useArgs } from 'storybook/preview-api';
import { fn } from 'storybook/test';

import TabsNav from './TabsNav';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Scrollable pill tabs on a soft track; the active tab is a solid primary pill. Controlled by a
 * numeric `value`.
 *
 * Used by `HealthPage` (with `SwipeableContent` for swipe navigation).
 *
 * Key props: `tabs` (`{ label, value, icon? }`), `value`, `onChange(value)`.
 *
 * Do: keep labels short (one word on phones). Don't: use it for primary app navigation — that is
 * the sidebar / mobile bottom nav.
 */
const meta = {
  title: 'Components/common/TabsNav',
  component: TabsNav,
  args: {
    value: 0,
    onChange: fn(),
    tabs: [
      { label: 'Tętno', value: 0, icon: <FavoriteBorderIcon /> },
      { label: 'Sen', value: 1, icon: <BedtimeOutlinedIcon /> },
      { label: 'Waga', value: 2, icon: <MonitorWeightOutlinedIcon /> },
    ],
  },
  render: function Render(args) {
    const [, updateArgs] = useArgs();
    return <TabsNav {...args} onChange={(value) => { args.onChange(value); updateArgs({ value }); }} />;
  },
} satisfies Meta<typeof TabsNav>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const TextOnly: Story = {
  args: {
    value: 1,
    tabs: [{ label: 'Przegląd', value: 0 }, { label: 'Trendy', value: 1 }, { label: 'Historia', value: 2 }],
  },
};

/** Many tabs scroll horizontally with arrow buttons. */
export const Overflow: Story = {
  args: {
    tabs: ['Tętno', 'HRV', 'Sen', 'Waga', 'Nawodnienie', 'Stres', 'Kroki', 'Kalorie'].map((label, value) => ({ label, value })),
  },
  decorators: [(Story) => <Box sx={{ maxWidth: 360 }}><Story /></Box>],
};
