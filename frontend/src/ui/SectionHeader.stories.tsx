import TuneIcon from '@mui/icons-material/Tune';
import { Button } from '@mui/material';

import SectionHeader from './SectionHeader';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Heading for a group of widgets inside a page, without a surface (e.g. the groups of
 * `features/settings/SettingsPage`).
 *
 * - Do: use `component="h2"` under the page h1, `h3` when nested under another section.
 * - Do: keep `action` to one small button or link ("See all").
 * - Don't: use it inside a card — a card's title is the `Panel` header (`title`/`description`).
 * - Don't: use it as the page title — that is `PageHeader`/`Page`.
 */
const meta = {
  title: 'UI/SectionHeader',
  component: SectionHeader,
  args: { eyebrow: 'Load', title: 'Training load and form', description: 'CTL, ATL and TSB from power-based TSS.', component: 'h2' },
  argTypes: { component: { control: 'inline-radio', options: ['h2', 'h3'] }, icon: { control: false }, action: { control: false } },
} satisfies Meta<typeof SectionHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithIconAndAction: Story = {
  args: { icon: <TuneIcon />, action: <Button size="small">See all</Button> },
};

export const TitleOnly: Story = { args: { eyebrow: undefined, description: undefined } };
