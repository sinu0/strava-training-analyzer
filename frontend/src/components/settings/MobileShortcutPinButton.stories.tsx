import { fn } from 'storybook/test';

import { uiPreferences } from '@/storybook/fixtures/settings';

import MobileShortcutPinButton from './MobileShortcutPinButton';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Pins the current screen to the mobile bottom navigation by replacing one of the four shortcuts
 * (menu of current shortcuts). When the path is already pinned it shows a green "pinned" chip.
 *
 * Used in `RoutePlannerPage` (pin the route planner).
 *
 * Key props: `label` (screen name), `path`, `preferences`, `saving`, `onSave(preferences)`.
 *
 * Do: pass a path that exists in `PRIMARY_NAVIGATION` so the bottom nav can render it.
 * Don't: add a fifth shortcut — it always replaces one.
 */
const meta = {
  title: 'Components/settings/MobileShortcutPinButton',
  component: MobileShortcutPinButton,
  args: { label: 'Trasy', path: '/routes', preferences: uiPreferences, saving: false, onSave: fn() },
} satisfies Meta<typeof MobileShortcutPinButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const AlreadyPinned: Story = { args: { label: 'Aktywności', path: '/activities' } };

export const Saving: Story = { args: { saving: true } };
