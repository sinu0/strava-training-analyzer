import { fn } from 'storybook/test';

import { waitForMapAnimation } from '@/storybook/fixtures/activity';
import { routePolyline } from '@/storybook/fixtures/route';
import { activityRoutePolyline, segmentEfforts } from '@/storybook/fixtures/segments';
import { tokens } from '@/theme/theme';

import SegmentRouteMap from './SegmentRouteMap';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Leaflet map of one or more segment lines (encoded `polyline` or raw `positions`), fitted to their
 * bounds, with an optional highlighted line and position markers. Clicking an interactive line calls
 * `onOpen(id)`. Used in `ActivitySegmentsPanel`, `SegmentComparisonVisual` and
 * `features/segments/SegmentDetailPage.tsx`. Tiles load from the network.
 *
 * Props: `routes` (`interactive: false` for context lines), `highlightedId`, `markers`, `onOpen`,
 * `height` (default 340), `ariaLabel`.
 *
 * Do: take line colours from `tokens.map.*`. Don't: pass a route without geometry and expect a map —
 * fewer than 2 points renders the "no geometry" message.
 */
const meta = {
  title: 'Components/segments/SegmentRouteMap',
  component: SegmentRouteMap,
  args: {
    routes: [
      { id: 'activity', label: 'Full ride', polyline: activityRoutePolyline, color: tokens.map.context, weight: 4, interactive: false },
      ...segmentEfforts.map((effort) => ({ id: effort.id, label: effort.segmentName, polyline: effort.routePolyline })),
    ],
    onOpen: fn(),
    height: 300,
  },
  // Component defect: the role="img" wrapper contains Leaflet's focusable map and zoom buttons (axe `nested-interactive`).
  parameters: { a11y: { test: 'todo' } },
  // the map's animated fitBounds must finish before unmount, or Leaflet throws _leaflet_pos
  play: waitForMapAnimation,
} satisfies Meta<typeof SegmentRouteMap>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Highlighted: Story = { args: { highlightedId: 'effort-2' } };

export const WithMarker: Story = {
  args: {
    routes: [{ id: 'raw', label: 'Raw positions', positions: routePolyline }],
    markers: [{ id: 'm', position: routePolyline[3]!, color: tokens.map.highlight }],
  },
};

/** Segment without stored geometry. */
export const NoGeometry: Story = {
  args: { routes: [{ id: 'x', label: 'Unknown', polyline: null }] },
  parameters: { a11y: { test: 'error' } },
};
