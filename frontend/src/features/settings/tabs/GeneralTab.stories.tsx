import { pendingApi } from '@/storybook/fixtures/pendingApi';
import { settingsQueries } from '@/storybook/fixtures/settingsScreens';

import GeneralTab from './GeneralTab';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Settings → General: colour mode, UI language and the mobile bottom-navigation shortcuts.
 *
 * Data: `useUiPreferences` → `GET /v2/ui-preferences` (key `['v2','ui-preferences']`), `useSaveUiPreferences` → `PUT /v2/ui-preferences`; theme and language come from `ThemeModeContext` / `useI18n`.
 * Built from `@/ui` `Surface`, `SkeletonCard`; sections `components/settings/{ThemeModeSettings,LanguageSettings,MobileNavigationSettings}`.
 *
 * Do: keep each section in its own `Surface`. Don't: persist theme/language through the API — they are local.
 */
const meta = {
  title: 'Features/settings/GeneralTab',
  component: GeneralTab,
  parameters: { queryData: settingsQueries() },
} satisfies Meta<typeof GeneralTab>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  // a11y todo (component defect): heading-order — settings sections use `h6` titles with no preceding heading.
  parameters: { a11y: { test: 'todo' } },
};

/** Preferences unseeded: shortcuts show a skeleton. */
export const Loading: Story = {
  // a11y todo (component defect): aria-progressbar-name — the @/ui LoadingState / SkeletonCard progress bar has no accessible name.
  parameters: { a11y: { test: 'todo' }, queryData: [] },
  beforeEach: pendingApi,
};
