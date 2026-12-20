import { Box } from '@mui/material';
import { fn } from 'storybook/test';

import { elevationPoints } from '@/storybook/fixtures/route';

import ElevationProfile from './ElevationProfile';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Elevation-over-distance area chart (Recharts, fills its parent's height), used in the route planner's elevation panel.
 *
 * Props: `points` (distance m, elevation m), `emptyLabel` / `elevationLabel` (text), `onHover(index | null)` drives the
 * highlighted point on the map.
 *
 * Do: keep `onHover` cheap — it fires on every mouse move. Don't: give it a parent without a
 * fixed height; the responsive chart collapses to 0 px.
 */
const meta = {
  title: 'UI/ElevationProfile',
  component: ElevationProfile,
  args: { points: elevationPoints, onHover: fn(), emptyLabel: 'Add points on the map to see the elevation profile', elevationLabel: 'Elevation' },
  decorators: [(Story) => <Box sx={{ height: 180, maxWidth: 720 }}><Story /></Box>],
} satisfies Meta<typeof ElevationProfile>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** No route drawn yet: shows the hint instead of an empty chart. */
export const Empty: Story = { args: { points: [] } };
