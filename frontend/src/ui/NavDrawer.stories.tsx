import CalendarMonthIcon from '@mui/icons-material/CalendarMonthOutlined';
import CloudIcon from '@mui/icons-material/CloudOutlined';
import HistoryIcon from '@mui/icons-material/History';
import SettingsIcon from '@mui/icons-material/SettingsOutlined';
import SpeedOutlinedIcon from '@mui/icons-material/SpeedOutlined';
import TodayIcon from '@mui/icons-material/TodayOutlined';
import { Stack, Typography } from '@mui/material';
import { fn } from 'storybook/test';

import BrandMark from './BrandMark';
import NavDrawer from './NavDrawer';
import StatusDot from './StatusDot';

import type { Meta, StoryObj } from '@storybook/react-vite';

const item = (key: string, label: string, icon: React.ReactNode, selected = false) => ({ key, label, icon, selected, onClick: fn() });

/**
 * Phone navigation drawer — `components/layout/Sidebar` below `md`, opened from the TopBar menu.
 * Brand header, a lead item without a caption, labelled groups and a status footer (`StatusDot` + caption).
 * `StatusDot` alone (with a `label`) is the privacy dot at the foot of the desktop rail.
 *
 * - Do: build the groups from `navigation/appNavigation.tsx`, as the rail and the tab bar do.
 * - Don't: put actions other than navigation in it.
 */
const meta = {
  title: 'UI/NavDrawer',
  component: NavDrawer,
  args: {
    open: true,
    width: 260,
    ariaLabel: 'Main navigation',
    brand: <BrandMark icon={<SpeedOutlinedIcon />} />,
    title: 'TRAINING LAB',
    subtitle: 'Local training analysis',
    groups: [
      { key: 'hero', items: [item('today', 'Today', <TodayIcon />, true)] },
      { key: 'main', label: 'Training', items: [item('plan', 'Plan', <CalendarMonthIcon />), item('history', 'History', <HistoryIcon />)] },
      { key: 'more', label: 'More', items: [item('weather', 'Weather', <CloudIcon />), item('settings', 'Settings', <SettingsIcon />)] },
    ],
    footer: (
      <Stack direction="row" spacing={0.8} sx={{ alignItems: 'center' }}>
        <StatusDot size={7} />
        <Typography variant="caption" color="text.secondary">Data stays on this computer</Typography>
      </Stack>
    ),
  },
  parameters: { layout: 'fullscreen' },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
} satisfies Meta<typeof NavDrawer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Light: Story = { globals: { theme: 'light' } };

/** The desktop rail's privacy dot: a named image. */
export const Dot: Story = { render: () => <StatusDot label="Data stays on this computer" /> };
