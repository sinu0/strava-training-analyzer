import { Box } from '@mui/material';
import { fn } from 'storybook/test';

import { generatedAlternatives, routePolyline, routeWaypoints } from '@/storybook/fixtures/route';

import RouteMap from './RouteMap';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * The route planner's map surface: `RouteDrawingMap` plus a floating carousel of generated route
 * suggestions (style chip, distance/elevation, previous/next, save). Used in
 * `features/routes/RoutePlannerPage.tsx`. Tiles load from the network — offline the map stays grey.
 *
 * Key props: drawing props passed to `RouteDrawingMap`; `generatedAlternatives` (empty hides the
 * carousel), `selectedAlternativeIndex`, `onCycleAlternative(±1)`, `onSelectAlternative`,
 * `onSaveAlternative`, `createRoutePending` (disables save).
 *
 * Do: give it a parent with a fixed height. Don't: add map interactions here — they belong in
 * `RouteDrawingMap`.
 */
const meta = {
  title: 'Components/route-planner/RouteMap',
  component: RouteMap,
  args: {
    waypoints: routeWaypoints,
    polyline: routePolyline,
    mapVariant: 'standard',
    weatherStops: [],
    showWeather: false,
    showCycleRoutes: false,
    highlightIdx: null,
    generatedAlternatives: [],
    selectedAlternativeIndex: 0,
    createRoutePending: false,
    onAddWaypoint: fn(),
    onMoveWaypoint: fn(),
    onRemoveWaypoint: fn(),
    onCycleAlternative: fn(),
    onSelectAlternative: fn(),
    onSaveAlternative: fn(),
  },
  decorators: [(Story) => <Box sx={{ height: 420, position: 'relative' }}><Story /></Box>],
} satisfies Meta<typeof RouteMap>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithSuggestions: Story = { args: { generatedAlternatives, selectedAlternativeIndex: 1 } };

export const Empty: Story = { args: { waypoints: [], polyline: [] } };
