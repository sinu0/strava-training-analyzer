import { Box } from '@mui/material';

import ProfileBand from './ProfileBand';

import type { Meta, StoryObj } from '@storybook/react-vite';

const FORM = [12, 14, 13, 18, 22, 19, 24, 28, 25, 30, 27, 23, 26, 21, 18, 20];

/**
 * Elevation-profile style band for trends (form, load, a route profile). It carries the shape, not exact values.
 *
 * - Do: put the current number next to it; mark "today" with `markerIndex`.
 * - Do: pass `ariaLabel` when the trend matters ("Forma rośnie od 6 tygodni"); omit it when decorative.
 * - Don't: use it when the reader needs axes — use Recharts in a `ChartFrame`.
 * - Fewer than 2 points draw a thin flat line (no data yet), not an error.
 */
const meta = {
  title: 'UI/ProfileBand',
  component: ProfileBand,
  args: { values: FORM, height: 72, ariaLabel: 'Forma rośnie od 6 tygodni' },
  argTypes: { height: { control: { type: 'range', min: 32, max: 160, step: 8 } } },
  decorators: [(Story) => <Box sx={{ maxWidth: 640 }}><Story /></Box>],
} satisfies Meta<typeof ProfileBand>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithMarker: Story = { args: { markerIndex: 9 } };

export const Decorative: Story = { args: { ariaLabel: undefined, height: 48 } };

export const NoData: Story = { args: { values: [], ariaLabel: 'Brak danych o formie' } };

/** Points 4–8 are lower bounds (rides without TSS): hatched above the line. */
export const PartialData: Story = {
  args: { markerIndex: 9, partial: FORM.map((_, index) => index >= 4 && index <= 8), ariaLabel: 'Forma; dni 5–9 mogą mieć większe obciążenie' },
};
