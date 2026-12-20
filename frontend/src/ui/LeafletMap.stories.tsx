import { Polyline } from 'react-leaflet';

import { demoPolyline } from '@/storybook/fixtures/activity';
import { decodePolyline, getRouteBounds } from '@/utils/map';

import LeafletMap from './LeafletMap';
import MapFrame from './MapFrame';

import type { Meta, StoryObj } from '@storybook/react-vite';

const positions = decodePolyline(demoPolyline);
const bounds = getRouteBounds(positions)!;

/**
 * The base of every Leaflet map: container filling its parent, themed base tiles with attribution, optional fit to
 * bounds (refits on resize) and the zoom-teardown guard. Feature layers (polylines, markers, handlers) go in as children.
 *
 * - Do: put it inside a `MapFrame` (or a sized parent), import it as `@/ui/LeafletMap` and lazy-load the screen.
 * - Don't: add a second `MapContainer` or `TileLayer` for the base map in a feature; it is not in the `@/ui` index so Leaflet stays out of the initial chunk.
 */
const meta = {
  title: 'UI/LeafletMap',
  component: LeafletMap,
  decorators: [(Story) => <MapFrame role="region" aria-label="Map" rounded sx={{ height: 280 }}><Story /></MapFrame>],
  args: { center: positions[0], zoom: 12, children: <Polyline positions={positions} /> },
} satisfies Meta<typeof LeafletMap>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const FitToBounds: Story = { args: { fit: { bounds, padding: 25, maxZoom: 15 } } };

export const StandardTiles: Story = { args: { tile: 'standard' } };
