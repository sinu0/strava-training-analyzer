import ReadinessGauge from './ReadinessGauge';
import StatusPill from './StatusPill';


import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * 270° readiness arc with the number in the display italic. The hero of the Today screen.
 *
 * - Do: pass the verdict as a `StatusPill` child ("Dobra").
 * - Do: pass `value={null}` when there is no score — it shows a dash and `emptyLabel`, never 0%.
 * - Don't: use it for arbitrary percentages; it means readiness for training.
 */
const meta = {
  title: 'UI/ReadinessGauge',
  component: ReadinessGauge,
  args: { value: 78, label: 'Gotowość', emptyLabel: 'Brak oceny', size: 220 },
  argTypes: {
    value: { control: { type: 'range', min: 0, max: 100, step: 1 } },
    size: { control: { type: 'range', min: 140, max: 320, step: 10 } },
  },
} satisfies Meta<typeof ReadinessGauge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  args: { children: <StatusPill label="Dobra" tone="success" variant="outline" size="sm" /> },
};

export const NoScore: Story = { args: { value: null } };

export const Low: Story = {
  args: { value: 32, children: <StatusPill label="Odpocznij" tone="warning" variant="outline" size="sm" /> },
};

export const Small: Story = { args: { size: 160, children: <StatusPill label="Dobra" tone="success" variant="outline" size="sm" /> } };
