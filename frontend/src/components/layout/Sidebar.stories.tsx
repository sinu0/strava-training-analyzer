import { Box } from '@mui/material';

import Sidebar from './Sidebar';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * App navigation. From `md` up: the `@/ui` `IconRail` — brand mark, main and secondary groups (from
 * `navigation/appNavigation.tsx`, labels as tooltips and accessible names), the current section as an
 * orange tile and the local-privacy dot. Below `md`: a temporary drawer with labelled groups, opened
 * from the TopBar menu. Used by `AppLayout` (`<Sidebar width={260} open={sidebarOpen} … />`).
 *
 * Props (phone drawer only): `width`, `open`, `onNavigateComplete` (closes the drawer). The rail is always shown.
 * Do: add destinations in `appNavigation.tsx`, not here — the mobile nav and settings read the same list.
 * Don't: give it its own colours; hover/selected states come from theme tokens.
 */
const meta = {
  title: 'Components/layout/Sidebar',
  component: Sidebar,
  args: { width: 260, open: true },
  parameters: { layout: 'fullscreen', route: '/' },
  decorators: [(Story) => <Box sx={{ display: 'flex', height: 720 }}><Story /></Box>],
} satisfies Meta<typeof Sidebar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const SecondaryRouteActive: Story = { parameters: { route: '/weather' } };

export const NestedRouteActive: Story = { parameters: { route: '/activities/act-3' } };

export const Light: Story = { globals: { theme: 'light' } };

/** Below `md` the navigation becomes a temporary drawer over the page. */
export const MobileDrawer: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};
