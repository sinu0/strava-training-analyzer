import { pendingApi } from '@/storybook/fixtures/pendingApi';
import { DEFAULT_UI_PREFERENCES } from '@/utils/uiPreferences';

import MorePage from './MorePage';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * More `/more` — tile links to the secondary screens (weather, profile, health, weight, data, settings)
 * and the mobile bottom-navigation editor.
 *
 * Data: `useUiPreferences` → `GET /v2/ui-preferences` (`['v2','ui-preferences']`, saved with `PUT`)
 * for `components/settings/MobileNavigationSettings`.
 * Built from `@/ui` `Page`, `Surface`; MUI `ButtonBase` tiles with theme tokens.
 *
 * Do: add new secondary screens as a tile here. Don't: duplicate bottom-nav entries as tiles.
 */
const meta = {
  title: 'Screens/MorePage',
  component: MorePage,
  // Unseeded requests stay pending (loading) instead of resolving with the dev server's index.html.
  beforeEach: pendingApi,
  // a11y todo (component defects): heading-order — MobileNavigationSettings title (subtitle1 → h6) skips levels;
  // Loading: aria-progressbar-name — the settings section's progress bar has no accessible name.
  parameters: { a11y: { test: 'todo' }, layout: 'fullscreen', route: '/more', queryData: [[['v2', 'ui-preferences'], DEFAULT_UI_PREFERENCES]] },
} satisfies Meta<typeof MorePage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Preferences still loading: tiles render, the navigation editor waits. */
export const Loading: Story = { parameters: { queryData: [] } };
