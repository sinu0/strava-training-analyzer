import { Box } from '@mui/material';
import { fn } from 'storybook/test';

import SettingsNav, { settingsPanelId, settingsTabId } from './SettingsNav';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Settings section switcher: vertical tab list with label + description on desktop (≥ md), scrollable
 * horizontal tab strip with labels only on phones. Tab ids / icons come from `settingsTabs.tsx`.
 *
 * Data: none — controlled by `SettingsPage` (`?tab=`).
 * Built from MUI `Tabs` / `Tab` with a token border (sticky on desktop, no card).
 *
 * The stories render an empty panel for the selected tab, as `SettingsPage` does, so `aria-controls` resolves.
 *
 * Do: add a tab in `settingsTabs.tsx` + messages, not here. Don't: render tab content inside the nav.
 */
const meta = {
  title: 'Features/settings/SettingsNav',
  component: SettingsNav,
  args: { value: 'general', onChange: fn() },
  argTypes: {
    value: { control: 'select', options: ['general', 'athlete', 'integrations', 'sync', 'ai', 'weather', 'equipment', 'sensors', 'maintenance'] },
  },
  render: args => (
    <Box sx={{ maxWidth: 320 }}>
      <SettingsNav {...args} />
      <Box role="tabpanel" id={settingsPanelId(args.value)} aria-labelledby={settingsTabId(args.value)} />
    </Box>
  ),
} satisfies Meta<typeof SettingsNav>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Desktop: Story = {};

export const SensorsSelected: Story = { args: { value: 'sensors' } };

export const Mobile: Story = {
  globals: { viewport: { value: 'mobile1' } },
  render: args => (
    <>
      <SettingsNav {...args} />
      <Box role="tabpanel" id={settingsPanelId(args.value)} aria-labelledby={settingsTabId(args.value)} />
    </>
  ),
};

export const Light: Story = { globals: { theme: 'light' } };
