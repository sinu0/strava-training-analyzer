import { Box } from '@mui/material';
import { fn } from 'storybook/test';

import { elevationPoints } from '@/storybook/fixtures/route';

import ElevationProfile from './ElevationProfile';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Elevation-over-distance area chart of a planned route (Recharts, fills its parent's height).
 * Used in the elevation panel of the route planner (`features/routes/RoutePlannerView.tsx`).
 *
 * Props: `points` (distance m, elevation m, gradient %), `onHover(index | null)` drives the
 * highlighted point on the map.
 *
 * Do: keep `onHover` cheap — it fires on every mouse move. Don't: give it a parent without a
 * fixed height; the responsive chart collapses to 0 px.
 */
const meta = {
  title: 'Components/route/ElevationProfile',
  component: ElevationProfile,
  args: { points: elevationPoints, onHover: fn() },
  decorators: [(Story) => <Box sx={{ height: 180, maxWidth: 720 }}><Story /></Box>],
} satisfies Meta<typeof ElevationProfile>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** No route drawn yet: shows the hint instead of an empty chart. */
export const Empty: Story = { args: { points: [] } };
