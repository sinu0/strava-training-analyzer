import { demoPmc, demoPmcSparse } from '@/storybook/fixtures/charts';

import PMChart from './PMChart';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Analysis adapter over the shared `@/ui` PmcChart (areas, like the Plan): CTL / ATL / TSB per day, with the
 * latest values above the chart. Used by `features/analysis/AnalysisPage.tsx` (training load).
 *
 * Props: `data` — `PmcData[]` ordered by date; `null` values are gaps, not zeros.
 *
 * Do: take series colours from `tokens.chart.pmc`. Don't: compute CTL/ATL here — the backend owns it.
 */
const meta = {
  title: 'Components/PMChart',
  component: PMChart,
  args: { data: demoPmc },
  decorators: [(Story) => <div style={{ width: 720 }}><Story /></div>],
} satisfies Meta<typeof PMChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Fresh install: first week not computed yet (gaps). */
export const MissingValues: Story = { args: { data: demoPmcSparse } };

export const Empty: Story = { args: { data: [] } };
