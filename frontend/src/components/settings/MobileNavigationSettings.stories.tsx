import { fn } from 'storybook/test';

import { uiPreferences, uiPreferencesIncomplete } from '@/storybook/fixtures/settings';
import { Panel } from '@/ui';

import MobileNavigationSettings from './MobileNavigationSettings';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Picks exactly four shortcuts for the mobile bottom navigation from `PRIMARY_NAVIGATION`.
 * Save is enabled only with four selected; a rejected `onSave` shows an error alert.
 *
 * Used in Settings → General (`GeneralTab.tsx`) and on the mobile "More" page (`MorePage.tsx`).
 *
 * Key props: `preferences` (initial `mobileNavigation`), `saving`, `onSave(preferences)`.
 *
 * Do: keep the count in step with `MobileBottomNav`. Don't: save partial selections.
 */
const meta = {
  title: 'Components/settings/MobileNavigationSettings',
  component: MobileNavigationSettings,
  args: { preferences: uiPreferences, saving: false, onSave: fn() },
  decorators: [(Story) => <Panel sx={{ pt: 2.5 }}><Story /></Panel>],
} satisfies Meta<typeof MobileNavigationSettings>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Three of four chosen: warning text, save disabled. */
export const Incomplete: Story = { args: { preferences: uiPreferencesIncomplete } };

export const Saving: Story = { args: { saving: true } };

/** Click "Save" to see the error alert from a rejected save. */
export const SaveFails: Story = { args: { onSave: fn(() => Promise.reject(new Error('409'))) } };
