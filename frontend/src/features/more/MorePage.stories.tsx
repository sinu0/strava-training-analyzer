import { DEFAULT_UI_PREFERENCES } from '@/utils/uiPreferences';

import MorePage from './MorePage';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * More `/more` — tile links to the secondary screens (weather, profile, health, weight, data, settings)
 * and the mobile bottom-navigation editor.
 *
 * Data: `useUiPreferences` → `GET /v2/ui-preferences` (`['v2','ui-preferences']`, saved with `PUT`)
 * for `features/settings/preferences/MobileNavigationSettings`.
 * Built from `@/ui` `Page`, `Panel`; MUI `ButtonBase` tiles with theme tokens.
 *
 * Do: add new secondary screens as a tile here. Don't: duplicate bottom-nav entries as tiles.
 */
const meta = {
  title: 'Screens/MorePage',
  component: MorePage,
  // Unseeded requests stay pending (loading) instead of resolving with the dev server's index.html.
  parameters: { layout: 'fullscreen', route: '/more', queryData: [[['v2', 'ui-preferences'], DEFAULT_UI_PREFERENCES]] },
} satisfies Meta<typeof MorePage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Preferences still loading: tiles render, the navigation editor waits. */
export const Loading: Story = { parameters: { queryData: [] } };
