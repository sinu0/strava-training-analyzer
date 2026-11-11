import { pendingApi } from '@/storybook/fixtures/pendingApi';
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
 * Built from `@/ui` `Page`, `SectionHeader` + `SettingsNav` + `tabs/*Tab`.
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
  // a11y todo (component defect): heading-order — General tab sections use `h6` titles after the SectionHeader.
  parameters: { a11y: { test: 'todo' } },
};

export const Athlete: Story = { parameters: { route: '/settings?tab=athlete' } };

export const Sync: Story = {
  // a11y todo (component defect): label — a form field in components/admin/SyncStatusSection has no label.
  parameters: { a11y: { test: 'todo' }, route: '/settings?tab=sync' },
};

export const Ai: Story = { parameters: { route: '/settings?tab=ai' } };

export const Equipment: Story = {
  // a11y todo (component defect): button-name, aria-progressbar-name, heading-order — EquipmentSection icon buttons and usage bars are unlabelled; subtitle2/subtitle1/h6 Typography renders as <h6> after a higher-level title.
  parameters: { a11y: { test: 'todo' }, route: '/settings?tab=equipment' },
};

export const Sensors: Story = {
  // a11y todo (component defect): heading-order — subtitle2/subtitle1/h6 Typography renders as <h6> after a higher-level title.
  parameters: { a11y: { test: 'todo' }, route: '/settings?tab=sensors' },
};

/** Unseeded queries: the athlete tab stays on its skeleton. */
export const Loading: Story = {
  // a11y todo (component defect): aria-progressbar-name — the @/ui LoadingState / MUI LinearProgress bar has no accessible name.
  parameters: { a11y: { test: 'todo' }, route: '/settings?tab=athlete', queryData: [] },
  beforeEach: pendingApi,
};
