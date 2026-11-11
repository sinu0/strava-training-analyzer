import { Box } from '@mui/material';

import { CHART, LOAD, NO_DATA } from '@/storybook/fixtures/ui';

import { DotMatrixRow } from './DotMatrix';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * One horizontal row of dots: a compact gauge for a single current value (CTL, ATL, form) next to a short
 * label. Used on the Today load card (`components/today/TrainingVisualizations`).
 *
 * - Do: stack several rows with the same `total` so they compare at a glance.
 * - Do: show the exact number in `valueLabel`; the dots are only the shape.
 * - Don't: pass a negative or fractional `filled` expecting it to show — it is rounded and clamped to 0…`total`.
 * - Don't: show a missing value as 0 dots with "0" — use the "—" label.
 */
const meta = {
  title: 'UI/DotMatrixRow',
  component: DotMatrixRow,
  args: { label: 'CTL', valueLabel: LOAD.ctl, filled: 9, total: 12, color: CHART.pmc.CTL },
  argTypes: {
    color: { control: 'color' },
    filled: { control: { type: 'range', min: 0, max: 24, step: 1 } },
    total: { control: { type: 'range', min: 6, max: 24, step: 1 } },
  },
  decorators: [(Story) => <Box sx={{ maxWidth: 360 }}><Story /></Box>],
} satisfies Meta<typeof DotMatrixRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Full: Story = { args: { label: 'ATL', valueLabel: LOAD.atl, filled: 12, color: CHART.pmc.ATL } };

export const WithoutValueLabel: Story = { args: { valueLabel: undefined } };

export const MissingData: Story = { args: { label: 'HRV', valueLabel: NO_DATA, filled: 0 } };
