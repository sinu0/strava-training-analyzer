import { demoPolyline, waitForMapAnimation } from '@/storybook/fixtures/activity';

import ActivityRoutePreview from './ActivityRoutePreview';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Static (non-interactive) Leaflet map of an activity's summary polyline with a "GPS route" badge.
 * Leaflet is lazy-loaded and, unless `priority`, only mounted when the box scrolls near the viewport.
 * Used by `ActivityListCardV2` and `features/history/ActivityDetailV2Page.tsx`.
 *
 * Props: `summaryPolyline`, `activityName` (aria label), `height`, `priority`,
 * `showEmptyState` (false → render nothing without a route).
 *
 * Do: use `LightweightRoutePreview` where a full map is too heavy (e.g. Today). Don't: make it
 * interactive — it sits inside clickable cards. Map tiles may not load offline; the frame still renders.
 */
const meta = {
  title: 'Components/activity/ActivityRoutePreview',
  component: ActivityRoutePreview,
  args: { activityName: 'Tempo przez Wieliczkę', summaryPolyline: demoPolyline, height: 240, priority: true },
  play: waitForMapAnimation,
} satisfies Meta<typeof ActivityRoutePreview>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** No GPS (trainer ride): placeholder with "no route". */
export const NoRoute: Story = { args: { summaryPolyline: null } };

/** No GPS and `showEmptyState={false}`: renders nothing. */
export const NoRouteHidden: Story = { args: { summaryPolyline: null, showEmptyState: false } };

/** Not yet visible: skeleton until the box scrolls into view. */
export const Deferred: Story = { args: { priority: false } };
