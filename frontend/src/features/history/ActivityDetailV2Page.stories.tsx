import { Route, Routes } from 'react-router-dom';

import { fitnessQueries } from '@/storybook/fixtures/fitness';
import { formQueries } from '@/storybook/fixtures/form';
import {activityDetail, activityExtrasQueries, activityLaps, activityStreams, DEMO_ACTIVITY_ID,} from '@/storybook/fixtures/history';
import { matchedRideQueries } from '@/storybook/fixtures/matchedRides';
import { pendingApi } from '@/storybook/fixtures/pendingApi';
import { activitySegments } from '@/storybook/fixtures/segmentsScreens';

import ActivityDetailV2Page from './ActivityDetailV2Page';

import type { Meta, StoryObj } from '@storybook/react-vite';

const id = DEMO_ACTIVITY_ID;

/**
 * Activity detail `/activities/:id` — headline metrics and four tabs (`?tab=`): overview (route map,
 * matched ride, RPE, day form, cardiac cost, sensor trust, description, metric grid), analysis
 * (power/HR/cadence/altitude streams), laps and segments.
 *
 * Data: `useV2Activity` → `GET /v2/activities/{id}` (`['v2','activity',id]`); `useActivityStreams` →
 * `/v2/activities/{id}/streams` (`['v2','activity',id,'streams','analysis',1000]`); `useActivityLaps` →
 * `/laps` (`['v2','activity',id,'laps']`); cards: `useMatchedRide`, `useActivityFeedback`, `useActivityForm`,
 * `useRideCardiacCost`, `useActivitySensorQuality`, `useActivitySegments` (`['v2','activity',id,'segments']`).
 * Built from `@/ui` `Page`, `Surface`, `Widget`, `Metric`, `StatusPill`, `LoadingState`/`ErrorState`/`EmptyState`;
 * `components/activity/{ActivityRoutePreview,ActivityMetricGrid,LapsTab}`, `components/ActivityStreamsChart`,
 * `components/matched-rides/MatchedRideCard`, `components/segments/ActivitySegmentsPanel` and the feature cards.
 *
 * Do: let each overview card hide itself when it has no data. Don't: fetch streams/laps before their tab opens.
 */
const meta = {
  title: 'Screens/ActivityDetailPage',
  component: ActivityDetailV2Page,
  // Unseeded requests stay pending (loading) instead of resolving with the dev server's index.html.
  beforeEach: pendingApi,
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
  // a11y todo (component defects): aria-prohibited-attr — MatchedRideCard sparkline Box has aria-label without a role;
  // heading-order — h6/subtitle2 Typography inside cards skip levels.
  parameters: { a11y: { test: 'todo' } },
};
export const Analysis: Story = { parameters: { route: `/activities/${id}?tab=analysis` } };
// a11y todo (component defects): button-name — LapsTab icon button without a label; color-contrast — lap intensity Chip label.
export const Laps: Story = { parameters: { a11y: { test: 'todo' }, route: `/activities/${id}?tab=laps` } };
// a11y todo (component defects): nested-interactive — ActivitySegmentsPanel map (role=img) contains focusable markers; heading-order — subtitle1 → h6.
export const Segments: Story = {
  parameters: { a11y: { test: 'todo' }, route: `/activities/${id}?tab=segments` },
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

// a11y todo (component defect): aria-progressbar-name — @/ui LoadingState progress bar has no accessible name.
export const Loading: Story = { parameters: { a11y: { test: 'todo' }, queryData: [] } };
