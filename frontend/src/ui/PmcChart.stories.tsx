import { Box } from '@mui/material';

import Panel from './Panel';
import PmcChart from './PmcChart';

import type { Meta, StoryObj } from '@storybook/react-vite';

const points = Array.from({ length: 42 }, (_, index) => {
  const ctl = 64 + index * 0.2;
  const atl = ctl + Math.sin(index / 1.1) * 9;
  return { label: `${index + 1}`, ctl: Number(ctl.toFixed(1)), atl: Number(atl.toFixed(1)), form: Number((ctl - atl).toFixed(1)) };
});

/**
 * Fitness (CTL), fatigue (ATL) and form (TSB) as soft areas over days, with an optional target-day `marker` and a legend
 * row whose right end takes an `action` (the range toggle). Plan → load scenario.
 *
 * Do: give unique day `label`s (the marker finds its day by label). Don't: use it for one series (`ChartFrame` + a line).
 */
const meta = {
  title: 'UI/PmcChart',
  component: PmcChart,
  args: {
    points,
    ariaLabel: 'Scenariusz obciążenia, 42 dni',
    legend: { ctl: 'CTL – forma', atl: 'ATL – zmęczenie', form: 'TSB – świeżość' },
  },
  decorators: [(Story) => <Box sx={{ maxWidth: 900 }}><Story /></Box>],
} satisfies Meta<typeof PmcChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};
/** Analysis: latest figures beside the legend, ISO labels shown as short dates, gaps for days not computed. */
export const LatestValuesAndGaps: Story = {
  args: {
    points: points.map((p, i) => ({ ...p, label: `2026-11-${String(i % 28 + 1).padStart(2, '0')}-${i}`, ctl: i < 4 ? null : p.ctl, atl: i < 4 ? null : p.atl, form: i < 4 ? null : p.form })),
    legendValues: { ctl: '66', atl: '71', form: '-5' },
    formatLabel: (label) => label.slice(5, 10),
  },
};
export const WithTarget: Story = { args: { marker: { at: '40', label: 'Start 20.12' } } };

/** `Panel highlight`: the accent frame of the item the screen is about (the target week tile beside the chart). */
export const HighlightedPanel: Story = {
  render: () => (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 200px)', gap: 1.5 }}>
      <Panel title="Tydz. 5" description="8–14 gru" headingComponent="h3">CTL 74</Panel>
      <Panel highlight title="Tydz. 6" description="15–21 gru" headingComponent="h3">CTL 73</Panel>
    </Box>
  ),
};
