import BarChartIcon from '@mui/icons-material/BarChartOutlined';
import DirectionsBikeIcon from '@mui/icons-material/DirectionsBikeOutlined';
import HomeIcon from '@mui/icons-material/HomeOutlined';
import PersonIcon from '@mui/icons-material/PersonOutlined';
import RouteIcon from '@mui/icons-material/RouteOutlined';
import SettingsIcon from '@mui/icons-material/SettingsOutlined';
import { Box } from '@mui/material';

import BrandMark from './BrandMark';
import IconRail from './IconRail';

import type { Meta, StoryObj } from '@storybook/react-vite';

const GROUPS = [
  [
    { key: 'today', label: 'Dzisiaj', to: '/', icon: <HomeIcon /> },
    { key: 'training', label: 'Plan', to: '/training', icon: <DirectionsBikeIcon /> },
    { key: 'analytics', label: 'Analiza', to: '/analytics', icon: <BarChartIcon /> },
    { key: 'routes', label: 'Trasy', to: '/routes', icon: <RouteIcon /> },
  ],
  [
    { key: 'profile', label: 'Profil', to: '/profile', icon: <PersonIcon /> },
    { key: 'settings', label: 'Ustawienia', to: '/settings', icon: <SettingsIcon /> },
  ],
];

/**
 * Narrow vertical app navigation (desktop). Labels are tooltips and accessible names; the current section is
 * an orange tile with `aria-current="page"`. On the phone use the bottom tab bar instead.
 *
 * - Do: group sections (main / account) — groups are separated by a hairline.
 * - Do: keep icons outlined and consistent.
 * - Don't: put in-screen views here — use `SegmentedTabs`.
 */
const meta = {
  title: 'UI/IconRail',
  component: IconRail,
  args: { groups: GROUPS, ariaLabel: 'Nawigacja główna' },
  parameters: { route: '/analytics' },
  decorators: [(Story) => <Box sx={{ height: 560, display: 'inline-block' }}><Story /></Box>],
} satisfies Meta<typeof IconRail>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const TodayActive: Story = { parameters: { route: '/' } };

export const WithHeaderAndFooter: Story = {
  args: {
    header: <BrandMark icon={<DirectionsBikeIcon />} />,
    footer: <Box aria-hidden sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: 'success.main' }} />,
  },
};
