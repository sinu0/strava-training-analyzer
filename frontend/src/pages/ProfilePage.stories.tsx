import { pendingApi } from '@/storybook/fixtures/pendingApi';
import { profileQueries } from '@/storybook/fixtures/profileScreens';

import ProfilePage from './ProfilePage';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Profile (`/profile`, from More): athlete hero (avatar, Strava status, FTP / weight / LTHR / HRmax /
 * CTL pills with edit dialogs), 4-week summary, activity streak heatmap, photo gallery, weekly km,
 * MMP trend, achievements and the personal-record wall; story and season-wrapped modals.
 *
 * Data (`hooks/useAnalytics`): `useProfile` → `GET /profile` (`['profile']`), `useFtpProgress` →
 * `/analytics/ftp-progress` (`['ftpProgress',undefined,undefined]`), `useWeeklySummaries(12)` →
 * `/analytics/weekly` (`['weeklySummaries',12]`), `useReadiness` → `/analytics/readiness` (`['readiness']`),
 * `useRecentActivities(200)` → `/activities` (`['recentActivities',200]`); `useStreakCalendar`/`useStreakStats`
 * → `/streak/*` (`['streak-calendar',year]`, `['streak-stats']`); `useAchievements` → `/gamification/achievements`
 * (`['achievements']`); `usePersonalRecords` → `/personal-records` (`['personal-records']`); `useWeeklyMmp` →
 * `/analytics/weekly-mmp` (`['weeklyMmp',from,to]`, last 12 weeks); `useUpdateProfile` → `PUT /profile`.
 * Built from `@/ui` `Page`, `Widget` and `components/profile/*`, `components/analytics/MmpTrendChart`, `SeasonWrappedModal`.
 *
 * Do: edit thresholds through the dialogs (limits from `PROFILE_LIMITS`). Don't: add new colour constants — the hero
 * still uses legacy `utils/colors`, migrate it to tokens when redesigning.
 */
const meta = {
  title: 'Screens/ProfilePage',
  component: ProfilePage,
  // a11y todo (component defect): heading-order — widget `subtitle*`/`h5` Typography skip levels after the page <h1>;
  // scrollable-region-focusable — the streak heatmap scroller is not keyboard-focusable; Loading: unnamed progress bars.
  parameters: { a11y: { test: 'todo' }, layout: 'fullscreen', route: '/profile', queryData: profileQueries() },
} satisfies Meta<typeof ProfilePage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** New user: Strava not connected, no rides, no thresholds. */
export const Empty: Story = { parameters: { queryData: profileQueries(true) } };

/** Unseeded queries: sections without data stay empty / loading. */
export const Loading: Story = { parameters: { queryData: [] }, beforeEach: pendingApi };
