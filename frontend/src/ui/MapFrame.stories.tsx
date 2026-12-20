import RouteOutlinedIcon from '@mui/icons-material/RouteOutlined';
import { Stack, Typography } from '@mui/material';

import MapFrame from './MapFrame';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * The box a map renders into — a Leaflet map (ride, segment, heatmap) or a drawn SVG route preview. Screens set its
 * height through layout `sx`; the background and the Leaflet corner radius come from `surface` and `rounded`.
 *
 * - Do: `rounded` for a map standing on its own; leave it off when the map fills a panel edge to edge.
 * - Do: `surface="canvas"` behind drawn SVG routes, `page` while Leaflet tiles load.
 * - Don't: style `.leaflet-container` in a screen — that is what this part is for.
 */
const meta = {
  title: 'UI/MapFrame',
  component: MapFrame,
  args: {
    surface: 'canvas', rounded: true, role: 'img', 'aria-label': 'Route preview', sx: { height: 220, display: 'grid', placeItems: 'center' },
    children: (
      <Stack spacing={0.5} sx={{ alignItems: 'center' }}>
        <RouteOutlinedIcon color="action" />
        <Typography color="text.secondary" variant="caption">No recorded route</Typography>
      </Stack>
    ),
  },
} satisfies Meta<typeof MapFrame>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const PageSurface: Story = { args: { surface: 'page' } };
