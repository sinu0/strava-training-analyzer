import { customMobileNavigation, shellQueries } from '@/storybook/fixtures/layout';

import MobileBottomNav from './MobileBottomNav';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Fixed bottom tab bar on phones (hidden from `md` up): four shortcuts the user picks on the More page
 * (`['v2', 'ui-preferences'].mobileNavigation`, defaults when missing or invalid) plus "Profil", which
 * opens the `/more` hub. Active tab = orange icon and label; routes outside the shortcuts select
 * "Profil". Used by `AppLayout`.
 *
 * Do: keep exactly four shortcuts — invalid saved lists fall back to the defaults.
 * Don't: add destinations here; they come from `PRIMARY_NAVIGATION` in `appNavigation.tsx`.
 * Stories run on a phone viewport because the bar is hidden on desktop.
 */
const meta = {
  title: 'Components/layout/MobileBottomNav',
  component: MobileBottomNav,
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  parameters: { layout: 'fullscreen', route: '/', queryData: shellQueries() },
} satisfies Meta<typeof MobileBottomNav>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const AnalysisActive: Story = { parameters: { route: '/analytics/power' } };

/** A route outside the four shortcuts highlights "Profil" (the `/more` hub). */
export const MoreActive: Story = { parameters: { route: '/weather' } };

export const CustomShortcuts: Story = {
  parameters: { route: '/routes', queryData: shellQueries({ preferences: customMobileNavigation }) },
};

/** The redesign set (`today-mobile.webp`): Dzisiaj, Plan, Analiza, Trasy + Profil. */
export const RedesignShortcuts: Story = {
  parameters: {
    queryData: shellQueries({ preferences: { ...customMobileNavigation, mobileNavigation: ['/', '/training', '/analytics', '/routes'] } }),
  },
};

export const Light: Story = { globals: { theme: 'light' } };

/** A saved list that is not exactly four known paths falls back to the default shortcuts. */
export const InvalidSavedShortcuts: Story = {
  parameters: { queryData: shellQueries({ preferences: { ...customMobileNavigation, mobileNavigation: ['/', '/removed-page'] } }) },
};
