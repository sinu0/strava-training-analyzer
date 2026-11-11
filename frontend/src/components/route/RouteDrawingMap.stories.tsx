import { Box } from '@mui/material';
import { fn } from 'storybook/test';

import { routePolyline, routeWaypoints } from '@/storybook/fixtures/route';
import { currentWeather, rainyWeather } from '@/storybook/fixtures/weather';

import RouteDrawingMap from './RouteDrawingMap';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Leaflet map for drawing a route: click adds a waypoint, drag moves it, clicking the route line
 * inserts a waypoint between two others; optional weather markers along the route.
 * Used by `RouteMap` (route planner). Tiles load from the network — offline the map stays grey.
 *
 * Props: `waypoints`, `polyline` (routed line), `mapVariant` ('standard' | 'cycling'),
 * `weatherStops` + `showWeather`, `highlightIndex` (point hovered on the elevation chart),
 * `onAddWaypoint` / `onMoveWaypoint` / `onRemoveWaypoint`.
 *
 * Do: give it a parent with a fixed height. Don't: put colour literals for markers here — use
 * `tokens.map.*`.
 */
const meta = {
  title: 'Components/route/RouteDrawingMap',
  component: RouteDrawingMap,
  args: {
    waypoints: routeWaypoints,
    polyline: routePolyline,
    mapVariant: 'standard',
    onAddWaypoint: fn(),
    onMoveWaypoint: fn(),
    onRemoveWaypoint: fn(),
  },
  argTypes: { mapVariant: { control: 'inline-radio', options: ['standard', 'cycling'] } },
  decorators: [(Story) => <Box sx={{ height: 360 }}><Story /></Box>],
} satisfies Meta<typeof RouteDrawingMap>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Nothing drawn yet: the planner's starting state. */
export const Empty: Story = { args: { waypoints: [], polyline: [] } };

export const WithWeather: Story = {
  args: {
    showWeather: true,
    weatherStops: [
      { id: 'start', label: 'Start', position: routePolyline[0]!, weather: currentWeather },
      { id: 'mid', label: '6 km', position: routePolyline[3]!, isLoading: true },
      { id: 'end', label: 'Finish', position: routePolyline[6]!, weather: rainyWeather },
      { id: 'none', label: '9 km', position: routePolyline[5]!, weather: null },
    ],
  },
};

export const HighlightedPoint: Story = { args: { highlightIndex: 3 } };
