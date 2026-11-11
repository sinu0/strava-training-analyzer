import { shellQueries, stravaMissing, syncInProgress, threeNewActivities } from '@/storybook/fixtures/layout';

import TopBar from './TopBar';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Sticky app bar: sidebar toggle, optional brand, global activity search (Enter →
 * `/activities?q=…`, hidden below `sm`), LOCAL chip, the lazy `TopBarSyncButton`, language and colour
 * mode toggles and the profile menu. Used by `AppLayout` (`<TopBar onToggleSidebar=… showBrand=… />`).
 *
 * Props: `onToggleSidebar`, `showBrand` (true when the sidebar is hidden or on mobile).
 * Do: keep new actions in the right-hand round-button cluster (`roundActionButtonSx`).
 * Don't: import analytics hooks directly here — that is why the sync button is lazy (entry bundle budget).
 */
const meta = {
  title: 'Components/layout/TopBar',
  component: TopBar,
  args: { onToggleSidebar: () => undefined, showBrand: true },
  parameters: { layout: 'fullscreen', queryData: shellQueries() },
} satisfies Meta<typeof TopBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Desktop with the sidebar open: the brand lives in the sidebar. */
export const WithoutBrand: Story = { args: { showBrand: false } };

export const NewActivities: Story = { parameters: { queryData: shellQueries({ check: threeNewActivities }) } };

export const Syncing: Story = {
  // a11y todo: the syncing CircularProgress has no accessible name (aria-progressbar-name).
  parameters: { queryData: shellQueries({ sync: syncInProgress }), a11y: { test: 'todo' } },
};

export const StravaNotConfigured: Story = { parameters: { queryData: shellQueries({ stravaConfig: stravaMissing }) } };

export const Mobile: Story = { globals: { viewport: { value: 'mobile1', isRotated: false } } };
