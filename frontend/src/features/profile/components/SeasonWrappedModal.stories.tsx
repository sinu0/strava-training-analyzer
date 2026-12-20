import { fn } from 'storybook/test';

import { demoSeasonWrapped } from '@/storybook/fixtures/charts';

import SeasonWrappedModal from './SeasonWrappedModal';

import type { Meta, StoryObj } from '@storybook/react-vite';

const YEAR = 2026;
const KEY = ['season-wrapped', YEAR];

/**
 * Full-screen "season wrapped" story: slides with yearly distance, elevation, best month, favourite
 * time of day, streaks and longest rides. "Next" steps through slides, the last one closes.
 * Data from `useSeasonWrapped(year)`; renders nothing while loading or without data.
 * Used by `features/profile/ProfilePage.tsx`.
 *
 * Slides are `ui/StorySlide`s. Props: `year`, `onClose`. Do: add a slide to `SLIDE_IDS` / `slideContent` with i18n keys under `wrapped.slides.<id>`.
 * Don't: show a slide with a missing optional value as 0 — skip or show "no data".
 */
const meta = {
  title: 'Components/SeasonWrappedModal',
  component: SeasonWrappedModal,
  args: { year: YEAR, onClose: fn() },
  parameters: { layout: 'fullscreen', queryData: [[KEY, demoSeasonWrapped]] },
} satisfies Meta<typeof SeasonWrappedModal>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Season without the optional longest / hilliest ride records. */
export const MissingRecords: Story = {
  parameters: {
    queryData: [[KEY, { ...demoSeasonWrapped, longestRideKm: undefined, longestRideName: undefined, mostElevationM: undefined, mostElevationName: undefined }]],
  },
};

/** While loading the modal renders nothing. */
export const Loading: Story = { parameters: { queryData: [] } };
