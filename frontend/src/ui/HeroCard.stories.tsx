import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import { Button } from '@mui/material';

import { HERO_IMAGE, HERO_IMAGE_ROUTES, RIDE, noop } from '@/storybook/fixtures/ui';

import HeroCard from './HeroCard';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Photographic hero surface. `overlay` puts text, glass figures and a round call-to-action on the photo
 * (the Today/dashboard hero); `split` keeps text on the card with the photo beside it (page intros such
 * as `features/analysis/AnalysisPage` and `features/plan/PlanPage`).
 *
 * - Do: use at most one hero per screen, at the top.
 * - Do: always give `image.alt`; the photo is content unless it is purely decorative.
 * - Do: use `headingComponent="h1"` when the hero is the page title (no `PageHeader` above it).
 * - Don't: put long text on `overlay` — the scrim only guarantees contrast for title/caption/one paragraph.
 */
const meta = {
  title: 'UI/HeroCard',
  component: HeroCard,
  parameters: { layout: 'padded' },
  args: {
    image: HERO_IMAGE,
    layout: 'overlay',
    eyebrow: 'Today’s session',
    title: 'Sweet spot 3×12',
    caption: 'Tue 11 Nov · Trainer',
    description: 'Three 12-minute blocks at 88–94% FTP with 5 minutes easy between them.',
    stat: { label: 'Session time', value: '90', unit: 'min' },
    metrics: [
      { id: 'tss', label: 'Load target', value: RIDE.tss, unit: 'TSS' },
      { id: 'if', label: 'Intensity', value: '0.86', unit: 'IF' },
    ],
    action: { label: 'Open the plan', onClick: noop },
    headingComponent: 'h2',
    minHeight: 380,
  },
  argTypes: {
    layout: { control: 'inline-radio', options: ['overlay', 'split'] },
    headingComponent: { control: 'inline-radio', options: ['h1', 'h2'] },
    image: { control: 'object' },
    children: { control: false },
  },
} satisfies Meta<typeof HeroCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const OverlayWithStartAction: Story = {
  args: { action: { label: 'Start workout', onClick: noop, icon: <PlayArrowIcon /> }, tags: ['ERG', 'FTP 265 W'], footnote: 'Planned by your coach for a TSB of −8.' },
};

export const OverlayMinimal: Story = {
  args: { eyebrow: undefined, caption: undefined, description: undefined, stat: undefined, metrics: undefined, action: undefined, minHeight: 260 },
};

export const Split: Story = {
  args: {
    layout: 'split',
    image: HERO_IMAGE_ROUTES,
    eyebrow: 'Analysis',
    title: 'Where your fitness comes from',
    description: 'Training load, power curve and zone distribution for the selected range.',
    tags: ['Last 6 weeks', 'Cycling only', '23 rides'],
    headingComponent: 'h1',
  },
};

export const SplitWithChildren: Story = {
  args: {
    layout: 'split',
    eyebrow: 'Plan',
    title: 'Build block · week 2 of 4',
    description: 'Target 420 TSS this week.',
    children: <Button variant="contained" sx={{ alignSelf: 'flex-start' }}>Add workout</Button>,
  },
};
