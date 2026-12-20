import { Route, Routes } from 'react-router-dom';

import AppLayout from '@/components/layout/AppLayout';
import AchievementsSection from '@/features/profile/components/AchievementsSection';
import FourWeekCyclingSummary from '@/features/profile/components/FourWeekCyclingSummary';
import PersonalRecordWall from '@/features/profile/components/PersonalRecordWall';
import ProfileGallery from '@/features/profile/components/ProfileGallery';
import StreakHeatmap from '@/features/profile/components/StreakHeatmap';
import WeeklyKmBarChart from '@/features/profile/components/WeeklyKmBarChart';
import { profileMessages } from '@/features/profile/messages';
import MmpTrendChart from '@/features/profile/mmp/MmpTrendChart';
import { buildProfileModel, type ProfileModelInput } from '@/features/profile/profileModel';
import ProfileView from '@/features/profile/ProfileView';
import { athleteProfile, ftpProgress, mmpRange, newAthleteProfile, profileQueries, readiness, weeklySummaries } from '@/storybook/fixtures/profileScreens';
import { Page } from '@/ui';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * The profile in the real shell at the mockup viewport (no mockup: the Today hero + list pattern): `ProfileView` takes
 * props only, the model is built from the fixtures with the real `buildProfileModel`; the sections are the real
 * hook-driven components on the seeded query cache (`profileQueries`).
 */
const meta = {
  title: 'Reference/Screens/Profile',
  parameters: { layout: 'fullscreen', route: '/profile', queryData: profileQueries() },
  globals: { viewport: { value: 'mockup' } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

function Screen({ data }: { data: Omit<ProfileModelInput, 't' | 'locale'> }) {
  const none = () => undefined;
  const { from, to } = mmpRange();
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/profile" element={(
          <Page maxWidth={1480}>
            <ProfileView
              model={buildProfileModel({ ...data, t: profileMessages.t, locale: 'pl-PL' })}
              onEdit={none} onWeekSummary={none} onSeasonWrapped={none}
              sections={{
                trainingSummary: <FourWeekCyclingSummary />,
                weeklyVolume: <WeeklyKmBarChart />,
                activityCalendar: <StreakHeatmap />,
                mmpTrend: <MmpTrendChart from={from} to={to} />,
                records: <PersonalRecordWall />,
                achievements: <AchievementsSection />,
                gallery: <ProfileGallery />,
              }}
            />
          </Page>
        )} />
      </Route>
    </Routes>
  );
}

export const Overview: Story = { render: () => <Screen data={{ profile: athleteProfile, ftpProgress, weekly: weeklySummaries, readiness }} /> };

/** New athlete: Strava not connected, no rides, no thresholds. */
export const Empty: Story = {
  parameters: { queryData: profileQueries(true) },
  render: () => <Screen data={{ profile: newAthleteProfile, weekly: [] }} />,
};
