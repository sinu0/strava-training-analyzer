import { profileQueries } from '@/storybook/fixtures/profileScreens';

import ProfilePage from './ProfilePage';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Profile (`/profile`, from More): display title + actions, identity (avatar, Strava status), a divided
 * `StatusList` of thresholds (FTP / weight / LTHR / HRmax / CTL / week distance / streak; edit buttons open
 * dialogs, missing values show `EmptyValue`), 4-week summary, activity streak heatmap, photo gallery, weekly km,
 * MMP trend, achievements and the personal-record wall; story and season-wrapped modals.
 *
 * Data (`hooks/useAnalytics`): `useProfile` → `GET /profile` (`['profile']`), `useFtpProgress` →
 * `/analytics/ftp-progress` (`['ftpProgress',undefined,undefined]`), `useWeeklySummaries(12)` →
 * `/analytics/weekly` (`['weeklySummaries',12]`), `useReadiness` → `/analytics/readiness` (`['readiness']`),
 * `useRecentActivities(200)` → `/activities` (`['recentActivities',200]`); `useStreakCalendar`/`useStreakStats`
 * → `/streak/*` (`['streak-calendar',year]`, `['streak-stats']`); `useAchievements` → `/gamification/achievements`
 * (`['achievements']`); `usePersonalRecords` → `/personal-records` (`['personal-records']`); `useWeeklyMmp` →
 * `/analytics/weekly-mmp` (`['weeklyMmp',from,to]`, last 12 weeks); `useUpdateProfile` → `PUT /profile`.
 * Built from `@/ui` `Page`, `PageHeader`, `StatusList`, `EmptyValue`, `StatusPill`, `Widget` and `components/profile/*`, `components/analytics/MmpTrendChart`, `SeasonWrappedModal`.
 *
 * Do: edit thresholds through the dialogs (limits from `PROFILE_LIMITS`). Don't: bring back the gradient hero or
 * hide a threshold row when it is missing — show it with `EmptyValue`.
 */
const meta = {
  title: 'Screens/ProfilePage',
  component: ProfilePage,
  parameters: { layout: 'fullscreen', route: '/profile', queryData: profileQueries() },
} satisfies Meta<typeof ProfilePage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** New user: Strava not connected, no rides, no thresholds. */
export const Empty: Story = { parameters: { queryData: profileQueries(true) } };

/** Unseeded queries: sections without data stay empty / loading. */
export const Loading: Story = { parameters: { queryData: [] } };

export const Phone: Story = { globals: { viewport: { value: 'mobile1' } } };

export const PhoneEmpty: Story = { ...Empty, globals: { viewport: { value: 'mobile1' } } };

export const Light: Story = { globals: { theme: 'light' } };
