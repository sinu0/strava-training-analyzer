import AddIcon from '@mui/icons-material/Add';
import CompareArrowsRoundedIcon from '@mui/icons-material/CompareArrowsRounded';
import DirectionsBikeOutlinedIcon from '@mui/icons-material/DirectionsBikeOutlined';
import { Box, Button } from '@mui/material';

import type { MockupCrop } from '@/storybook/reference/crops';

import PageHeader from './PageHeader';
import StatusPill from './StatusPill';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * The page title block (eyebrow + display-italic h1 from `tokens.type.display` + description + status pills +
 * actions). Normally rendered by `Page` from its
 * `title`/`subtitle`/`meta`/`actions` props; use it directly only for a page that does not use `Page`.
 *
 * - Do: keep one primary action; put secondary ones in a menu.
 * - Do: use `meta` for data state (freshness, source), as `StatusPill`s.
 * - Don't: render it twice on a page — it is the page's only h1.
 * - Don't: use it for a group inside a page — that is `SettingsSection`.
 */
const meta = {
  title: 'UI/PageHeader',
  component: PageHeader,
  args: {
    title: 'Training plan',
    description: 'Build block · week 2 of 4 · target 420 TSS.',
    eyebrow: 'Plan',
  },
  argTypes: { meta: { control: false }, actions: { control: false } },
} satisfies Meta<typeof PageHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithMetaAndActions: Story = {
  args: {
    meta: (
      <>
        <StatusPill label="Data fresh" tone="success" variant="outline" dot />
        <StatusPill label="LOCAL" tone="success" size="sm" />
      </>
    ),
    actions: <Button variant="contained" startIcon={<AddIcon />}>Add workout</Button>,
  },
};

export const TitleOnly: Story = { args: { description: undefined, eyebrow: undefined } };

export const LongTitle: Story = {
  args: { title: 'Threshold progression from base to build with two recovery weeks', description: 'Long titles wrap; actions move below on phones.' },
};

/** Ride detail: the sport in a large accent bubble left of the title (`icon`); crop of `activity-detail.webp`. */
export const WithIcon: Story = {
  args: {
    eyebrow: undefined, title: 'Morning Ride', description: '6.09.2026, 10:49 · Kolarstwo', icon: <DirectionsBikeOutlinedIcon />,
    actions: <Button variant="outlined" startIcon={<CompareArrowsRoundedIcon />}>Porównaj przejazdy</Button>,
  },
  decorators: [(Story) => <Box sx={{ width: 1455 }}><Story /></Box>],
  parameters: { layout: 'fullscreen', mockup: { src: 'redesign/activity-detail.webp', rect: [106, 52, 1455, 72] } satisfies MockupCrop },
};
