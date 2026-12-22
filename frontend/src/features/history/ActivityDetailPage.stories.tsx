import { Route, Routes } from 'react-router-dom';

import { aiRideText } from '@/storybook/fixtures/aiTexts';
import { fitnessQueries } from '@/storybook/fixtures/fitness';
import { formQueries } from '@/storybook/fixtures/form';
import {activityDetail, activityExtrasQueries, activityLaps, activityStreams, DEMO_ACTIVITY_ID,} from '@/storybook/fixtures/history';
import { matchedRideQueries } from '@/storybook/fixtures/matchedRides';
import { activitySegments } from '@/storybook/fixtures/segmentsScreens';

import ActivityDetailPage from './ActivityDetailPage';

import type { Meta, StoryObj } from '@storybook/react-vite';

const id = DEMO_ACTIVITY_ID;

/**
 * Activity detail `/activities/:id` — the hooks adapter of `ActivityDetailView` (template: `Reference/Screens/Activity detail`).
 * Header, `KeyNumbersBand`, five `SegmentedTabs` (`?tab=`): overview (map, streams, summary + zones, stat panels,
 * same-route comparison, top segments, RPE), analysis (all streams, elevation, metrics, cardiac cost, day form, sensor trust),
 * laps, segments and comparison.
 *
 * Data: `useV2Activity` → `GET /v2/activities/{id}` (`['v2','activity',id]`); `useActivityStreams` (with the page) →
 * `/streams` (`['v2','activity',id,'streams','analysis',1000]`); `useMatchedRide`, `useActivitySegments`
 * (`['v2','activity',id,'segments']`); `useActivityLaps` on the laps tab; cards: `useActivityFeedback`, `useActivityForm`,
 * `useRideCardiacCost`, `useActivitySensorQuality`. Mapping: `buildActivityDetailModel`.
 *
 * Do: let each model-backed panel hide itself when it has no data; show a missing number as `EmptyValue`.
 * Don't: style anything here — the look lives in `@/ui`.
 */
const meta = {
  title: 'Screens/ActivityDetailPage',
  component: ActivityDetailPage,
  // Unseeded requests stay pending (loading) instead of resolving with the dev server's index.html.
  render: () => <Routes><Route path="/activities/:id" element={<ActivityDetailPage />} /></Routes>,
  parameters: {
    layout: 'fullscreen',
    route: `/activities/${id}`,
    queryData: [
      [['v2', 'activity', id], activityDetail],
      [['v2', 'ai-texts', `rides/${id}`], aiRideText],
      [['v2', 'activity', id, 'streams', 'analysis', 1000], activityStreams],
      [['v2', 'activity', id, 'laps'], activityLaps],
      [['v2', 'activity', id, 'segments'], activitySegments],
      ...matchedRideQueries(id),
      ...fitnessQueries(id),
      ...formQueries(id),
      ...activityExtrasQueries(id),
    ],
  },
} satisfies Meta<typeof ActivityDetailPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
};
export const Analysis: Story = { parameters: { route: `/activities/${id}?tab=analysis` } };
export const Laps: Story = { parameters: { route: `/activities/${id}?tab=laps` } };
export const Segments: Story = {
  parameters: { route: `/activities/${id}?tab=segments` },
};
export const Compare: Story = { parameters: { route: `/activities/${id}?tab=compare` } };

/** A bare manual ride: no route, no metrics, no model results, not rated yet (every optional card hides or asks). */
export const Minimal: Story = {
  parameters: {
    queryData: [
      [['v2', 'activity', id], { ...activityDetail, summaryPolyline: null, description: null, metrics: [], deviceWatts: false }],
      [['v2', 'matched-ride', 'activity', id], null],
      [['v2', 'fitness', 'ride', id], null],
      [['v2', 'form', 'activity', id], null],
      [['v2', 'activity-feedback', id], null],
      [['v2', 'sensors', 'activity', id], null],
    ],
  },
};

/** Ride without a power meter or HR strap: power, heart rate and cadence fall back to a calm dash. */
export const NoPowerNoHeartRate: Story = {
  parameters: {
    queryData: [
      [['v2', 'activity', id], {
        ...activityDetail, deviceWatts: null, avgPowerW: null, maxPowerW: null, avgHeartrate: null, maxHeartrate: null,
        avgCadence: null, maxCadence: null, metrics: [],
      }],
      ...meta.parameters.queryData.slice(1),
    ],
  },
};

export const Mobile: Story = { globals: { viewport: { value: 'mobile1', isRotated: false } } };
export const MobileAnalysis: Story = {
  parameters: { route: `/activities/${id}?tab=analysis` },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};
export const Light: Story = { globals: { theme: 'light' } };
export const LightAnalysis: Story = { parameters: { route: `/activities/${id}?tab=analysis` }, globals: { theme: 'light' } };

export const Loading: Story = { parameters: { queryData: [] } };
