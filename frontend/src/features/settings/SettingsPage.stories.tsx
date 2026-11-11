import { settingsQueries } from '@/storybook/fixtures/settingsScreens';

import SettingsPage from './SettingsPage';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * `/settings?tab=` — `SettingsNav` (vertical on desktop, scrollable strip on phones) next to the active
 * tab panel with its `SectionHeader`. Only the active tab mounts, so only its queries run.
 *
 * Data per tab (all seeded here via `settingsQueries()`): general `['v2','ui-preferences']`; athlete /
 * integrations `['profile']`, `['stravaConfig']`; sync `['syncStatus']`, `['autoSyncConfig']`; ai
 * `['v2','ai-settings']`, `['aiStatus']`, `['aiValidationReport']`; weather `['weatherJobStatus']`,
 * `['weatherLocations']`; equipment `['equipment']`; sensors `['v2','sensors','periods'|'calibration']`.
 * Built from `@/ui` `Page`, `PageHeader` (display title), `SectionHeader` + `SettingsNav` + `tabs/*Tab`.
 *
 * Do: add new settings as a tab in `settingsTabs.tsx`. Don't: mount inactive tabs.
 */
const meta = {
  title: 'Screens/SettingsPage',
  component: SettingsPage,
  parameters: { layout: 'fullscreen', route: '/settings', queryData: settingsQueries() },
} satisfies Meta<typeof SettingsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
};

export const Athlete: Story = { parameters: { route: '/settings?tab=athlete' } };

export const Sync: Story = {
  parameters: { route: '/settings?tab=sync' },
};

export const Ai: Story = { parameters: { route: '/settings?tab=ai' } };

export const Equipment: Story = {
  parameters: { route: '/settings?tab=equipment' },
};

export const Sensors: Story = {
  parameters: { route: '/settings?tab=sensors' },
};

/** Unseeded queries: the athlete tab stays on its skeleton. */
export const Loading: Story = {
  parameters: { route: '/settings?tab=athlete', queryData: [] },
};

export const Phone: Story = { globals: { viewport: { value: 'mobile1' } } };

/** Light theme on the athlete tab. */
export const LightAthlete: Story = { ...Athlete, globals: { theme: 'light' } };

export const LightGeneral: Story = { ...Default, globals: { theme: 'light' } };
