import RouteOutlinedIcon from '@mui/icons-material/RouteOutlined';

import { noop } from '@/storybook/fixtures/ui';

import Panel from '../Panel';
import EmptyState from './EmptyState';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Centred "nothing here yet" state with an icon or illustration and an optional call to action (e.g.
 * `features/routes/RoutePlannerView` (saved routes), `features/profile/components/ProfileGallery`). `ChartFrame` uses it for `empty`.
 *
 * - Do: say what is missing and how to get it ("Sync a ride with a power meter").
 * - Do: use an illustration from `public/illustrations/empty-*.png` on full screens; the icon in small cards.
 * - Don't: use it for errors (`ErrorState`) or while loading (`LoadingState`/`SkeletonCard`).
 * - Don't: show an empty chart or a row of zeros instead of it.
 */
const meta = {
  title: 'UI/EmptyState',
  component: EmptyState,
  args: { title: 'No rides yet', description: 'Connect Strava and sync your activities to see them here.' },
  argTypes: { icon: { control: false }, illustration: { control: 'text' }, action: { control: 'object' } },
  decorators: [(Story) => <Panel sx={{ pt: 2.5 }}><Story /></Panel>],
} satisfies Meta<typeof EmptyState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithAction: Story = { args: { action: { label: 'Sync Strava', onClick: noop } } };

export const CustomIcon: Story = {
  args: { icon: <RouteOutlinedIcon />, title: 'No saved routes', description: 'Plan a route and save it to reuse it later.', action: { label: 'Plan a route', onClick: noop } },
};

export const WithIllustration: Story = {
  args: { illustration: '/illustrations/empty-activities.png', title: 'No activities in this range', description: 'Try a longer time range.' },
};

export const TitleOnly: Story = { args: { description: undefined } };
