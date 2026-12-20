import { profileQueries } from '@/storybook/fixtures/profileScreens';

import ProfilePage from './ProfilePage';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Profile (`/profile`, from More): display title + streak verdict + actions; hero = identity (avatar, display name,
 * Strava status) and key numbers (W/kg, CTL, week distance, streak) beside a divided
 * `StatusList` of thresholds (FTP / weight / LTHR / HRmax; edit buttons open
 * dialogs, missing values show `EmptyValue`); canvas sections (no cards): 4-week summary, weekly volume, accent
 * activity heatmap,
 * MMP trend, personal records (`StatusList`), achievements and the photo gallery; story and season-wrapped modals.
 *
 * Data (`features/profile/useProfile`): `useProfile` → `GET /profile` (`['profile']`), `useFtpProgress` →
 * `/analytics/ftp-progress` (`['ftpProgress',undefined,undefined]`), `useWeeklySummaries(12)` →
 * `/analytics/weekly` (`['weeklySummaries',12]`), `useReadiness` → `/analytics/readiness` (`['readiness']`),
 * `useRecentActivities(200)` → `/v2/activities` (`['recentActivities',200]`); `useStreakCalendar`/`useStreakStats`
 * → `/streak/*` (`['streak-calendar',year]`, `['streak-stats']`); `useAchievements` → `/gamification/achievements`
 * (`['achievements']`); `usePersonalRecords` → `/personal-records` (`['personal-records']`); `useWeeklyMmp` →
 * `/analytics/weekly-mmp` (`['weeklyMmp',from,to]`, last 12 weeks); `useUpdateProfile` → `PUT /profile`.
 * Adapter `ProfilePage` → `buildProfileModel` → `ProfileView` (scenic header, identity + key numbers, thresholds list, sections in `Panel`s);
 * the sections are `features/profile/components/*`, `features/profile/mmp/MmpTrendChart`; modals `SummaryStoryModal`, `SeasonWrappedModal`.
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
