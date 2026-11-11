import SyncIcon from '@mui/icons-material/Sync';
import { Button } from '@mui/material';

import Page from './Page';
import StatusPill from './StatusPill';
import Widget from './Widget';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Page shell: width constraint, breadcrumbs and the standard `PageHeader` (h1). Nearly every route renders
 * inside it (e.g. `features/matched-rides/MatchedRidesPage`, and the lazy routes in `App.tsx`).
 *
 * - Do: give every route one `Page` so the h1, spacing and entry animation are the same everywhere.
 * - Do: use `maxWidth` (`sm`/`md`/`lg`/`xl` or px) for forms and reading pages; leave it unset for dashboards.
 * - Do: add `breadcrumbs` for detail pages (activity, segment) so the way back is visible.
 * - Don't: add a second h1 inside — use `SectionHeader` for groups of widgets.
 */
const meta = {
  title: 'UI/Page',
  component: Page,
  parameters: { layout: 'padded' },
  args: {
    title: 'Matched rides',
    subtitle: 'Rides on the same route, compared by time, power and conditions.',
    eyebrow: 'Analysis',
    children: <Widget title="Col de la Madone · 12 efforts">Best effort 38:12 at 286 W.</Widget>,
  },
  argTypes: {
    maxWidth: { control: 'select', options: [undefined, 'sm', 'md', 'lg', 'xl', 720] },
    children: { control: false },
    meta: { control: false },
    actions: { control: false },
  },
} satisfies Meta<typeof Page>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithMetaAndActions: Story = {
  args: {
    meta: <StatusPill label="Synced 5 min ago" tone="success" variant="outline" dot />,
    actions: <Button variant="contained" startIcon={<SyncIcon />}>Sync Strava</Button>,
  },
};

export const WithBreadcrumbs: Story = {
  args: {
    title: 'Sweet spot 3×12',
    subtitle: 'Tue 11 Nov · 57.5 km · 84 TSS',
    eyebrow: undefined,
    breadcrumbs: [{ label: 'History', href: '/history' }, { label: 'Sweet spot 3×12' }],
  },
};

export const NarrowForm: Story = { args: { maxWidth: 'sm', title: 'Athlete profile', subtitle: 'FTP, weight and heart-rate zones.' } };

export const WithoutHeader: Story = { args: { title: undefined, subtitle: undefined, eyebrow: undefined } };
