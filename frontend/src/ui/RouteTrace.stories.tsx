import { demoPolyline } from '@/storybook/fixtures/activity';
import { routeGeometryFromPolyline } from '@/utils/map';

import RouteTrace from './RouteTrace';

import type { Meta, StoryObj } from '@storybook/react-vite';

const geometry = routeGeometryFromPolyline(demoPolyline);

/**
 * Map-less SVG trace of a ride, no Leaflet and no tiles. `thumb` is the small trace of a list row (history);
 * `panel` is the framed preview with a road backdrop and start/finish markers (Today). Geometry comes from
 * `routeGeometryFromPolyline` in `utils/map`; the aria label and the empty caption come in as props.
 *
 * - Do: use it on screens loaded at startup. Don't: add tiles — use `ActivityMap` for a real map.
 */
const meta = {
  title: 'UI/RouteTrace',
  component: RouteTrace,
  args: { path: geometry?.path ?? null, start: geometry?.start, end: geometry?.end, ariaLabel: 'Route trace: Tempo ride' },
} satisfies Meta<typeof RouteTrace>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Thumb: Story = {};

export const Panel: Story = { args: { variant: 'panel', height: 250, emptyLabel: 'No recorded route' } };

/** No GPS data: a quiet route icon (and the caption in `panel`). */
export const NoRoute: Story = { args: { variant: 'panel', path: null, start: undefined, end: undefined, height: 150, emptyLabel: 'No recorded route' } };

export const NoRouteThumb: Story = { args: { path: null, start: undefined, end: undefined } };
