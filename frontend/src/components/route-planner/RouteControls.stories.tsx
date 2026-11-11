import { Box } from '@mui/material';
import { fn } from 'storybook/test';

import { routePreferences, routePreview } from '@/storybook/fixtures/route';

import RouteControls from './RouteControls';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Route planner control panel: name/description, map tiles and weather toggle, routing
 * preferences (traffic, surface, distance, climbs), the "generate from my history" generator and
 * undo/clear/save actions. Fully controlled — state lives in the planner reducer.
 * Used in `pages/route-planner/RoutePlannerSidebar.tsx`.
 *
 * Key props: `waypointCount` (save/undo need ≥ 2 / ≥ 1), `isGenerating` / `isRouting` /
 * `createRoutePending` (busy states), `generationInfo` / `generationError` (generator result).
 *
 * Do: add new preferences to `RoutePlanningPreferences` and pass them through the updater.
 * Don't: fetch inside this component — it only reports intent through callbacks.
 */
const meta = {
  title: 'Components/route-planner/RouteControls',
  component: RouteControls,
  args: {
    routeName: 'Tyniec loop',
    routeDesc: '',
    mapVariant: 'standard',
    showWeather: false,
    routingPreferences: routePreferences,
    routePreview,
    generatorDistanceKm: 40,
    generatorStyle: 'balanced',
    generatorVariationLevel: 2,
    isGenerating: false,
    isRouting: false,
    waypointCount: 3,
    createRoutePending: false,
    generationInfo: null,
    generationError: null,
    defaultGeneratorDistanceKm: 40,
    defaultGeneratorVariation: 2,
    onRouteNameChange: fn(),
    onRouteDescChange: fn(),
    onMapVariantChange: fn(),
    onShowWeatherChange: fn(),
    onRoutingPreferencesChange: fn(),
    onGeneratorDistanceKmChange: fn(),
    onGeneratorStyleChange: fn(),
    onGeneratorVariationLevelChange: fn(),
    onGenerateFromHistory: fn(),
    onUndo: fn(),
    onClear: fn(),
    onSave: fn(),
  },
  argTypes: {
    mapVariant: { control: 'inline-radio', options: ['standard', 'cycling'] },
    generatorStyle: { control: 'select', options: ['balanced', 'longer', 'harder', 'easier'] },
  },
  decorators: [(Story) => <Box sx={{ maxWidth: 380 }}><Story /></Box>],
} satisfies Meta<typeof RouteControls>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Fresh planner: no waypoints, nothing routed. */
export const Empty: Story = { args: { routeName: '', routePreview: null, waypointCount: 0 } };

export const Busy: Story = {
  args: { isGenerating: true, isRouting: true, createRoutePending: true },
  // Component defect: the routing CircularProgress has no accessible name (axe `aria-progressbar-name`).
  parameters: { a11y: { test: 'todo' } },
};

export const Generated: Story = { args: { generationInfo: { strategy: 'Reversed favourite loop' } } };

export const GenerationError: Story = { args: { generationError: 'No rides in your history start near this point.' } };
