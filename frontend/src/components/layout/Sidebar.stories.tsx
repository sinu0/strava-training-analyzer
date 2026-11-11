import { Box } from '@mui/material';

import Sidebar from './Sidebar';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Grouped primary navigation: brand header, the "Today" hero item, the main group and the "More"
 * group (both from `navigation/appNavigation.tsx`) and the local-privacy footer. The item matching the
 * current route is highlighted. Used by `AppLayout` (`<Sidebar width={260} open={sidebarOpen} … />`).
 *
 * Props: `width` (drawer width), `open`, `onNavigateComplete` (closes the temporary drawer on mobile).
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

export const Closed: Story = { args: { open: false } };

/** Below `md` the sidebar becomes a temporary drawer over the page. */
export const MobileDrawer: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  // a11y todo: the temporary Drawer renders role="dialog" without an accessible name (aria-dialog-name).
  parameters: { a11y: { test: 'todo' } },
};
