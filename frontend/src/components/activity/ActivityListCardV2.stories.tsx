import { fn } from 'storybook/test';

import { demoActivity, demoActivityMinimal, waitForMapAnimation } from '@/storybook/fixtures/activity';

import ActivityListCardV2 from './ActivityListCardV2';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * One ride in the activity history: route preview on the left, date, name, key stats
 * (distance, time, elevation, speed, power, heart rate) and benefit / score / segment pills.
 * Used by `features/history/HistoryPage.tsx`.
 *
 * Props: `activity` (`ActivitySummary`), `onOpen(id)` for the "details" action, `priority`
 * to load the map immediately (first cards above the fold) instead of on scroll.
 *
 * Do: keep missing values as "no data" (`—`), never 0. Don't: put fetching in here — the page owns data.
 */
const meta = {
  title: 'Components/activity/ActivityListCardV2',
  component: ActivityListCardV2,
  args: { activity: demoActivity, onOpen: fn(), priority: true },
  play: waitForMapAnimation,
} satisfies Meta<typeof ActivityListCardV2>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Ride without GPS, power, heart rate or training effect. */
export const MissingData: Story = { args: { activity: demoActivityMinimal } };

/** Below the fold: the map waits for the card to scroll into view. */
export const LazyMap: Story = { args: { priority: false } };
