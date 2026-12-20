import { CHART } from '@/storybook/fixtures/ui';

import ChartTooltipCard from './ChartTooltipCard';
import LegendDot from './LegendDot';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * The raised card a custom chart tooltip renders into: a title (the date or step) and label/value rows.
 *
 * - Do: use it for Recharts `content` and hand-drawn SVG charts that need more than `useChartVisuals().tooltip`.
 * - Do: put a `LegendDot size="body"` in `label` when the row names a series.
 * - Don't: use it for a plain one-value tooltip — the default Recharts tooltip with `useChartVisuals()` is enough.
 */
const meta = {
  title: 'UI/ChartTooltipCard',
  component: ChartTooltipCard,
  args: {
    title: '12.03.2026',
    rows: [
      { key: 'ctl', label: <LegendDot size="body" color={CHART.pmc.CTL} label="Fitness" />, value: '61.4', note: '+0.8' },
      { key: 'atl', label: <LegendDot size="body" color={CHART.pmc.ATL} label="Fatigue" />, value: '72.1', note: '+3.2' },
      { key: 'tsb', label: <LegendDot size="body" color={CHART.pmc.TSB} label="Form" />, value: '-10.7', note: '−2.4' },
    ],
  },
} satisfies Meta<typeof ChartTooltipCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

/** Note lines only: the workout profile tooltip (step, % FTP, duration). */
export const NotesOnly: Story = {
  args: { title: 'Sweet spot', rows: [{ key: 'power', label: '90% FTP' }, { key: 'duration', label: '12:00' }] },
};
