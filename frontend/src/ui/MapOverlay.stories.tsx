import { Box, Button, Stack, Typography } from '@mui/material';

import { HERO_IMAGE_ROUTES } from '@/storybook/fixtures/ui';

import MapFrame from './MapFrame';
import MapOverlay from './MapOverlay';
import PageDots from './PageDots';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Frosted surfaces over an interactive map (`components/route/RouteDrawingMap`, `components/route-planner/RouteMap`),
 * shown here inside a `MapFrame` — the rounded hairline frame that clips a map (`components/weather/WeatherStudioMap`).
 *
 * - Do: keep the top-left corner free — Leaflet's zoom control sits there; badges go top-right.
 * - Do: position it with `sx` (absolute + offsets); the look comes from `shape`.
 * - Don't: cover the bottom-right attribution with a card.
 */
const meta = {
  title: 'UI/MapOverlay',
  component: MapOverlay,
  args: { shape: 'pill', children: <Typography variant="caption">Cycling profile · OpenStreetMap</Typography> },
  argTypes: { shape: { control: 'inline-radio', options: ['pill', 'card'] }, children: { control: false } },
  decorators: [(Story) => (
    <MapFrame sx={{ height: 360 }}>
      <Box component="img" src={HERO_IMAGE_ROUTES.src} alt={HERO_IMAGE_ROUTES.alt} sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      <Story />
    </MapFrame>
  )],
} satisfies Meta<typeof MapOverlay>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Badge: Story = { args: { sx: { position: 'absolute', top: 12, right: 12 } } };

/** The planner's suggestion card with clickable `PageDots` (`surface="panel"`). */
export const Card: Story = {
  args: {
    shape: 'card',
    sx: { position: 'absolute', left: 16, bottom: 16, width: 320 },
    children: (
      <Stack spacing={1}>
        <Typography variant="subtitle2">Loop via the lake</Typography>
        <Typography variant="caption" color="text.secondary">Quiet roads, two short climbs</Typography>
        <PageDots surface="panel" count={3} current={0} onSelect={() => undefined} dotLabel={(i) => `Show suggestion ${i + 1}`} />
        <Button size="small" variant="outlined">Save as route</Button>
      </Stack>
    ),
  },
};
