import { shellQueries, stravaMissing, syncInProgress, threeNewActivities } from '@/storybook/fixtures/layout';

import TopBar from './TopBar';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Slim sticky app bar: menu toggle (phones only — opens the navigation drawer), wordmark, centred
 * activity search pill (Enter → `/activities?q=…`, hidden below `sm`), LOCAL chip, the lazy
 * `TopBarSyncButton`, language and colour mode toggles and the profile menu. Used by `AppLayout`.
 *
 * Props: `onToggleSidebar`, `showBrand` (wordmark; the brand mark itself sits in the desktop rail).
 * Do: keep new actions in the right-hand compact round-button cluster (`layout/roundButtonSx.ts`).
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

export const Light: Story = { globals: { theme: 'light' } };

export const WithoutBrand: Story = { args: { showBrand: false } };

export const NewActivities: Story = { parameters: { queryData: shellQueries({ check: threeNewActivities }) } };

export const Syncing: Story = {
  parameters: { queryData: shellQueries({ sync: syncInProgress }) },
};

export const StravaNotConfigured: Story = { parameters: { queryData: shellQueries({ stravaConfig: stravaMissing }) } };

export const Mobile: Story = { globals: { viewport: { value: 'mobile1', isRotated: false } } };
