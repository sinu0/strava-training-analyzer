import MapOutlinedIcon from '@mui/icons-material/MapOutlined';
import { Box, Typography } from '@mui/material';

import { getThemeTokens } from '@/theme/theme';

import ColorRamp from './ColorRamp';
import MapFrame from './MapFrame';
import MapOverlay from './MapOverlay';

import type { Meta, StoryObj } from '@storybook/react-vite';

const DENSITY = getThemeTokens('dark').map.densityStops.map(stop => stop.color);

/**
 * A box floating over a map corner, above the Leaflet panes and controls.
 *
 * - Do: `panel` for map statistics and legends, `pill` for a one-line badge.
 * - Do: put it inside a `MapFrame` with `position: 'relative'` (layout `sx`).
 * - Don't: cover the zoom controls (top-left) or the attribution (bottom-right).
 */
const meta = {
  title: 'UI/MapOverlay',
  component: MapOverlay,
  args: { placement: 'top-right', title: 'Intensity', minWidth: 220, children: <ColorRamp colors={DENSITY} scale={['Less often', 'More often']} /> },
  decorators: [(Story) => <MapFrame surface="canvas" sx={{ position: 'relative', height: 260 }}><Story /></MapFrame>],
} satisfies Meta<typeof MapOverlay>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Pill: Story = {
  args: {
    placement: 'bottom-left', shape: 'pill', title: undefined, minWidth: undefined,
    children: <><MapOutlinedIcon fontSize="inherit" color="primary" /><Typography variant="caption">GPS route</Typography></>,
  },
};

export const Statistics: Story = {
  args: {
    placement: 'bottom-left', title: undefined, minWidth: 160,
    children: <Box><Typography variant="caption" component="p">Total 4 210 km</Typography><Typography variant="caption" component="p">Routes 312</Typography></Box>,
  },
};
