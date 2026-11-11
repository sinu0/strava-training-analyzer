import DirectionsBikeOutlinedIcon from '@mui/icons-material/DirectionsBikeOutlined';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';
import { Box, IconButton, Stack } from '@mui/material';

import { CTL_TREND, LOAD, NO_DATA, RIDE } from '@/storybook/fixtures/ui';

import Metric from './Metric';
import Sparkline from './Sparkline';
import StatusPill from './StatusPill';
import Widget from './Widget';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * The standard dashboard card: `Surface` + `WidgetHeader` + body — the most used container of the app
 * (e.g. `components/admin/AiStatusSection`, `components/admin/BackgroundJobsInfo`). Accepts all `Surface`
 * props (`variant`, `padding`, `interactive`…).
 *
 * - Do: use `media` for edge-to-edge content (a map, a chart) under the padded header.
 * - Do: keep `action` to one element (a `StatusPill`, a small `ProgressTrack`, an icon menu).
 * - Do: set `headingComponent` so heading levels follow the page outline (h2 under the page h1).
 * - Don't: build cards from `Card`/`Paper` + Typography; use `Widget`. For charts with states use `ChartFrame`.
 */
const meta = {
  title: 'UI/Widget',
  component: Widget,
  args: {
    title: 'Last ride',
    subtitle: RIDE.name,
    icon: <DirectionsBikeOutlinedIcon />,
    variant: 'default',
    padding: 'md',
    headingComponent: 'h2',
    children: (
      <Stack direction="row" useFlexGap sx={{ gap: 3, flexWrap: 'wrap' }}>
        <Metric variant="stat" label="Distance" value={RIDE.distanceKm} unit="km" />
        <Metric variant="stat" label="Elevation" value={RIDE.elevationM} unit="m" />
        <Metric variant="stat" label="Time" value={RIDE.duration} unit="h" />
      </Stack>
    ),
  },
  argTypes: {
    variant: { control: 'inline-radio', options: ['default', 'accent', 'muted', 'glass', 'outlined'] },
    padding: { control: 'inline-radio', options: ['none', 'sm', 'md'] },
    iconTone: { control: 'select', options: [undefined, 'neutral', 'primary', 'secondary', 'success', 'warning', 'error', 'info'] },
    headingComponent: { control: 'inline-radio', options: ['h2', 'h3', 'h4', 'div'] },
    icon: { control: false },
    action: { control: false },
    media: { control: false },
    children: { control: false },
  },
} satisfies Meta<typeof Widget>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithAction: Story = {
  args: { action: <StatusPill label="87%" tone="primary" variant="solid" dot /> },
};

export const WithMenuAction: Story = {
  args: { action: <IconButton aria-label="Widget options"><MoreHorizIcon /></IconButton> },
};

export const Accent: Story = { args: { variant: 'accent', iconTone: 'primary' } };

export const WithMedia: Story = {
  args: {
    title: 'Fitness (CTL)',
    subtitle: undefined,
    children: <Metric variant="hero" label="Today" value={LOAD.ctl} />,
    media: <Box sx={{ px: 0 }}><Sparkline values={CTL_TREND} grid={false} height={80} ariaLabel="CTL trend over 6 weeks" /></Box>,
  },
};

export const BodyOnly: Story = { args: { title: undefined, subtitle: undefined, icon: undefined } };

export const MissingData: Story = {
  args: {
    title: 'Recovery',
    subtitle: 'No Garmin data for last night',
    children: (
      <Stack direction="row" useFlexGap sx={{ gap: 3, flexWrap: 'wrap' }}>
        <Metric label="HRV" value={NO_DATA} />
        <Metric label="Resting HR" value={NO_DATA} />
        <Metric label="Sleep" value={NO_DATA} />
      </Stack>
    ),
  },
};
