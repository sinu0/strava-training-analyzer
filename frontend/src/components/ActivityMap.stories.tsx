import { demoGeoJson, demoPolyline, demoStreams, waitForMapAnimation } from '@/storybook/fixtures/activity';

import ActivityMap from './ActivityMap';

import type { Meta, StoryObj } from '@storybook/react-vite';

const angles = demoStreams.timeStream.slice(0, 120).map((_, i) => (i / 119) * 2 * Math.PI);

/**
 * Leaflet map of an activity route, fitted to its bounds. Takes the first available source:
 * GeoJSON, lat/lng streams, then the summary polyline. Used through `activity/ActivityRoutePreview`
 * (history list and activity detail).
 *
 * Props: `geoJson` / `latStream` + `lngStream` / `summaryPolyline`, `minHeight`, `interactive`,
 * `showAttribution`, `preview` (thumbnail style).
 *
 * Do: keep tile URLs in `constants/mapTiles.ts` and route colours in tokens. Don't: import it eagerly
 * on startup screens — Leaflet is heavy, lazy-load it. Tiles may fail to load offline; the map still renders.
 */
const meta = {
  title: 'Components/ActivityMap',
  component: ActivityMap,
  args: { summaryPolyline: demoPolyline, minHeight: 320 },
  play: waitForMapAnimation,
} satisfies Meta<typeof ActivityMap>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const FromGeoJson: Story = { args: { summaryPolyline: null, geoJson: demoGeoJson } };

export const FromStreams: Story = {
  args: {
    summaryPolyline: null,
    latStream: angles.map((a) => 50.0614 + 0.03 * Math.sin(a)),
    lngStream: angles.map((a) => 19.9366 + 0.05 * (1 - Math.cos(a))),
  },
};

/** Thumbnail mode used in cards: no controls, no attribution. */
export const Preview: Story = { args: { preview: true, interactive: false, showAttribution: false, minHeight: 200 } };

/** No GPS data: "no route" message instead of a map. */
export const NoRoute: Story = { args: { summaryPolyline: null } };
