import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { waitForMapAnimation } from '@/storybook/fixtures/activity';
import { activitySegments } from '@/storybook/fixtures/segments';

import ActivitySegmentsPanel from './ActivitySegmentsPanel';

import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';

const segmentsKey = ['v2', 'activity', 'activity-1', 'segments'];

/** Puts the segments query in flight before the panel mounts, so it renders loading or error deterministically. */
const inFlight = (outcome: 'pending' | 'error'): Decorator => function InFlight(Story) {
  const client = useQueryClient();
  useState(() => client.prefetchQuery({
    queryKey: segmentsKey,
    queryFn: () => (outcome === 'pending' ? new Promise(() => {}) : Promise.reject(new Error('503'))),
  }));
  return <Story />;
};

/**
 * "Segments" tab of an activity: map of the ride with every matched Strava segment, then one row
 * per effort (rank trophy, time, gap to PR, power/HR/speed/cadence) with an inline preview map and a
 * link to the segment analysis. Fetches through `useActivitySegments(activityId)`.
 * Used in `features/history/ActivityDetailV2Page.tsx` (tab `segments`).
 *
 * Props: `activityId`. States: loading, error with retry, empty (text depends on `availability`:
 * PENDING = still importing, otherwise unavailable), partial-PB warning chip when
 * `personalBestConfirmed` is false. Missing metrics render "—".
 *
 * Do: keep row metrics nullable ("—"). Don't: compute ranks here — they come from the backend.
 */
const meta = {
  title: 'Components/segments/ActivitySegmentsPanel',
  component: ActivitySegmentsPanel,
  args: { activityId: 'activity-1' },
  parameters: {
    queryData: [[segmentsKey, activitySegments]],
    // Component defect (SegmentRouteMap): role="img" wraps Leaflet's focusable controls (axe `nested-interactive`).
    a11y: { test: 'todo' },
  },
  // the map's animated fitBounds must finish before unmount, or Leaflet throws _leaflet_pos
  play: waitForMapAnimation,
} satisfies Meta<typeof ActivitySegmentsPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Backfill not finished: PR ranks may still change. */
export const PartialPersonalBests: Story = {
  parameters: { queryData: [[segmentsKey, { ...activitySegments, personalBestConfirmed: false }]] },
};

export const MissingMetrics: Story = {
  parameters: {
    queryData: [[segmentsKey, {
      ...activitySegments,
      routePolyline: null,
      efforts: activitySegments.efforts.map((effort) => ({
        ...effort, averagePowerW: null, averageHeartrate: null, averageCadence: null, personalRank: 0, differenceToBestSec: null,
      })),
    }]],
  },
};

export const EmptyPending: Story = {
  parameters: { queryData: [[segmentsKey, { ...activitySegments, availability: 'PENDING', efforts: [] }]], a11y: { test: 'error' } },
};

export const EmptyUnavailable: Story = {
  parameters: { queryData: [[segmentsKey, { ...activitySegments, availability: 'UNAVAILABLE', efforts: [] }]], a11y: { test: 'error' } },
};

// Component defect (@/ui LoadingState): its LinearProgress has no accessible name (axe `aria-progressbar-name`).
export const Loading: Story = { parameters: { queryData: [], a11y: { test: 'todo' } }, decorators: [inFlight('pending')] };

export const LoadError: Story = { parameters: { queryData: [], a11y: { test: 'error' } }, decorators: [inFlight('error')] };
