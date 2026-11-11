import { Route, Routes } from 'react-router-dom';

import { fitnessQueries } from '@/storybook/fixtures/fitness';
import { formQueries } from '@/storybook/fixtures/form';
import {activityDetail, activityExtrasQueries, activityLaps, activityStreams, DEMO_ACTIVITY_ID,} from '@/storybook/fixtures/history';
import { matchedRideQueries } from '@/storybook/fixtures/matchedRides';
import { activitySegments } from '@/storybook/fixtures/segmentsScreens';

import ActivityDetailV2Page from './ActivityDetailV2Page';

import type { Meta, StoryObj } from '@storybook/react-vite';

const id = DEMO_ACTIVITY_ID;

/**
 * Activity detail `/activities/:id` — display-italic title, a row of key numbers and four `SegmentedTabs` (`?tab=`):
 * overview (route map + flat sections with `StatusList` rows: summary metrics, matched rides, RPE, day form, cardiac cost,
 * sensor trust), analysis (elevation `ProfileBand` over the detailed power/HR/cadence/altitude chart), laps and segments.
 *
 * Data: `useV2Activity` → `GET /v2/activities/{id}` (`['v2','activity',id]`); `useActivityStreams` →
 * `/v2/activities/{id}/streams` (`['v2','activity',id,'streams','analysis',1000]`); `useActivityLaps` →
 * `/laps` (`['v2','activity',id,'laps']`); cards: `useMatchedRide`, `useActivityFeedback`, `useActivityForm`,
 * `useRideCardiacCost`, `useActivitySensorQuality`, `useActivitySegments` (`['v2','activity',id,'segments']`).
 * Built from `@/ui` `Page`, `PageHeader`, `Surface`, `Widget`, `Metric`, `EmptyValue`, `SegmentedTabs`, `ProfileBand`, `StatusPill`, `LoadingState`/`ErrorState`/`EmptyState`;
 * `components/activity/{ActivityRoutePreview,ActivityMetricGrid,LapsTab}`, `components/ActivityStreamsChart`,
 * `components/matched-rides/MatchedRideCard`, `components/segments/ActivitySegmentsPanel` and the feature cards.
 *
 * Do: let each overview card hide itself when it has no data; show a missing key number as `EmptyValue`.
 * Don't: fetch streams/laps before their tab opens.
 */
const meta = {
  title: 'Screens/ActivityDetailPage',
  component: ActivityDetailV2Page,
  // Unseeded requests stay pending (loading) instead of resolving with the dev server's index.html.
  render: () => <Routes><Route path="/activities/:id" element={<ActivityDetailV2Page />} /></Routes>,
  parameters: {
    layout: 'fullscreen',
    route: `/activities/${id}`,
    queryData: [
      [['v2', 'activity', id], activityDetail],
      [['v2', 'activity', id, 'streams', 'analysis', 1000], activityStreams],
      [['v2', 'activity', id, 'laps'], activityLaps],
      [['v2', 'activity', id, 'segments'], activitySegments],
      ...matchedRideQueries(id),
      ...fitnessQueries(id),
      ...formQueries(id),
      ...activityExtrasQueries(id),
    ],
  },
} satisfies Meta<typeof ActivityDetailV2Page>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
};
export const Analysis: Story = { parameters: { route: `/activities/${id}?tab=analysis` } };
export const Laps: Story = { parameters: { route: `/activities/${id}?tab=laps` } };
export const Segments: Story = {
  parameters: { route: `/activities/${id}?tab=segments` },
};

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
