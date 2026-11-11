import { LOAD, RIDE } from '@/storybook/fixtures/ui';

import Metric from './Metric';
import Widget from './Widget';
import WidgetGrid, { WidgetCell } from './WidgetGrid';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Responsive 12-column grid with the standard gap; one column on phones. `WidgetCell` sets how many
 * columns a card spans on desktop (`span`) and on tablets (`tablet`). See the `/design-system` catalogue.
 *
 * - Do: lay out dashboards as cells of 4/6/8/12 so rows line up.
 * - Do: use `tablet` when a desktop third would be too narrow on md screens.
 * - Don't: set widths on widgets themselves; let the cell decide.
 * - Don't: nest grids for simple rows of figures — a `Stack` is enough.
 */
const meta = {
  title: 'UI/WidgetGrid',
  component: WidgetGrid,
  parameters: { layout: 'padded' },
  args: { columns: 12, children: null },
  argTypes: { columns: { control: { type: 'range', min: 4, max: 12, step: 1 } }, children: { control: false } },
} satisfies Meta<typeof WidgetGrid>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => (
    <WidgetGrid {...args}>
      <WidgetCell span={8}><Widget title="Last ride"><Metric variant="hero" label="Training load" value={RIDE.tss} unit="TSS" /></Widget></WidgetCell>
      <WidgetCell span={4}><Widget title="Fitness"><Metric variant="hero" label="CTL" value={LOAD.ctl} /></Widget></WidgetCell>
      <WidgetCell span={4} tablet={6}><Widget title="Fatigue"><Metric label="ATL" value={LOAD.atl} /></Widget></WidgetCell>
      <WidgetCell span={4} tablet={6}><Widget title="Form"><Metric label="TSB" value={LOAD.tsb} tone="warning" /></Widget></WidgetCell>
      <WidgetCell span={4}><Widget title="Power"><Metric label="NP" value={RIDE.normalizedPowerW} unit="W" /></Widget></WidgetCell>
    </WidgetGrid>
  ),
};

export const HalfAndHalf: Story = {
  render: (args) => (
    <WidgetGrid {...args}>
      <WidgetCell span={6}><Widget title="Distance"><Metric value={RIDE.distanceKm} unit="km" label="This ride" /></Widget></WidgetCell>
      <WidgetCell span={6}><Widget title="Heart rate"><Metric value={RIDE.avgHr} unit="bpm" label="Average" /></Widget></WidgetCell>
    </WidgetGrid>
  ),
};
