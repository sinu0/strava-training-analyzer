import { demoPolyline } from '@/storybook/fixtures/activity';

import LightweightRoutePreview from './LightweightRoutePreview';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Map-less SVG trace of a summary polyline with start/end markers — no Leaflet, no tiles.
 * Used by `features/today/TodayWidget.tsx` (latest ride on the Today screen).
 *
 * Props: `summaryPolyline`, `activityName` (aria label), `height`.
 *
 * Do: prefer it on screens loaded at startup. Don't: add map tiles — use `ActivityRoutePreview` then.
 */
const meta = {
  title: 'Components/activity/LightweightRoutePreview',
  component: LightweightRoutePreview,
  args: { activityName: 'Tempo przez Wieliczkę', summaryPolyline: demoPolyline, height: 250 },
} satisfies Meta<typeof LightweightRoutePreview>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** No GPS data: placeholder. */
export const NoRoute: Story = { args: { summaryPolyline: null } };

/** Corrupt polyline: falls back to the same placeholder instead of crashing. */
export const InvalidPolyline: Story = { args: { summaryPolyline: '!!' } };
