import { rideCardiacCost } from '@/storybook/fixtures/fitness';

import RideCardiacCostCard from './RideCardiacCostCard';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Cardiac cost of one ride (heart rate vs the model's expectation, in bpm) and its durability by
 * work done (kJ bins). Shown on the activity detail overview.
 *
 * Data: `useRideCardiacCost(activityId)` → `GET /v2/fitness/activities/{id}` (key `['v2','fitness','ride',id]`).
 * Built from `@/ui` `Widget`, `Metric`, `StatusPill`.
 *
 * Do: use tone only for the ±3 bpm "usual" band. Don't: render without a model result (it returns null).
 */
const meta = {
  title: 'Features/fitness/RideCardiacCostCard',
  component: RideCardiacCostCard,
  args: { activityId: 'demo-ride-1' },
  parameters: { queryData: [[['v2', 'fitness', 'ride', 'demo-ride-1'], rideCardiacCost]] },
} satisfies Meta<typeof RideCardiacCostCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const CheaperThanUsual: Story = {
  // a11y todo (component defect): heading-order — a `subtitle2` Typography renders as <h6> right after the Widget title.
  parameters: { a11y: { test: 'todo' } },
};

export const Costlier: Story = {
  parameters: { queryData: [[['v2', 'fitness', 'ride', 'demo-ride-1'], { ...rideCardiacCost, residualBpm: 4.3, durability: [] }]] },
};
