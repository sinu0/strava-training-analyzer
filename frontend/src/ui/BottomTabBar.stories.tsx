import CalendarMonthIcon from '@mui/icons-material/CalendarMonthOutlined';
import HistoryIcon from '@mui/icons-material/History';
import PersonOutlineIcon from '@mui/icons-material/PersonOutlineOutlined';
import RouteIcon from '@mui/icons-material/RouteOutlined';
import TodayIcon from '@mui/icons-material/TodayOutlined';
import { Box } from '@mui/material';
import { fn } from 'storybook/test';

import BottomTabBar from './BottomTabBar';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Phone tab bar — `components/layout/MobileBottomNav` feeds it the four saved shortcuts plus "Profile".
 * Fixed to the bottom edge and hidden from `md` up (the desktop has the `IconRail`).
 *
 * - Do: keep it at five items at most, labels of one short word.
 * - Don't: use it inside a page — it is the app's navigation landmark.
 */
const meta = {
  title: 'UI/BottomTabBar',
  component: BottomTabBar,
  args: {
    ariaLabel: 'Main navigation',
    value: '/plan',
    onChange: fn(),
    items: [
      { value: '/', label: 'Today', icon: <TodayIcon /> },
      { value: '/plan', label: 'Plan', icon: <CalendarMonthIcon /> },
      { value: '/activities', label: 'History', icon: <HistoryIcon /> },
      { value: '/routes', label: 'Routes', icon: <RouteIcon /> },
      { value: '/more', label: 'Profile', icon: <PersonOutlineIcon /> },
    ],
  },
  parameters: { layout: 'fullscreen' },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  decorators: [(Story) => <Box sx={{ height: 240 }}><Story /></Box>],
} satisfies Meta<typeof BottomTabBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Light: Story = { globals: { theme: 'light' } };
