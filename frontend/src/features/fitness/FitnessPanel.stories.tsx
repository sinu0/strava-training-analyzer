import { emptyHrModelHistory, FITNESS_RANGE, fitnessQueries } from '@/storybook/fixtures/fitness';
import { pendingApi } from '@/storybook/fixtures/pendingApi';

import FitnessPanel from './FitnessPanel';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Analysis → Fitness tab: training state, latest heart-rate model markers (power at 80 % HRmax, τ,
 * LT1/LT2) against a fixed reference period, two trend charts, forecast and training blocks.
 *
 * Data: `useHrModelHistory(from,to)` → `GET /v2/fitness/hr-model` plus the hooks of
 * `TrainingStateCard`, `ForecastCard`, `TrainingBlocksCard` (`useFitness.ts`).
 * Built from `@/ui` `Widget`, `Metric`, `StatusPill`, `ChartFrame` + `useChartVisuals` (Recharts), `LoadingState`, `ErrorState`.
 *
 * Do: keep series colours from the palette. Don't: plot unreliable days (they are filtered out).
 */
const meta = {
  title: 'Features/fitness/FitnessPanel',
  component: FitnessPanel,
  args: { ...FITNESS_RANGE },
  // a11y todo (component defects): heading-order — `subtitle2`/`subtitle1` render as <h6> after the Widget/ChartFrame title;
  // Loading: aria-progressbar-name — the @/ui LoadingState progress bar has no accessible name.
  parameters: { a11y: { test: 'todo' }, queryData: fitnessQueries() },
} satisfies Meta<typeof FitnessPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Empty: Story = {
  parameters: { queryData: [[['v2', 'fitness', 'hr-model', FITNESS_RANGE.from, FITNESS_RANGE.to], emptyHrModelHistory]] },
};

/** Requests never resolve (`pendingApi`), so the panel stays loading. */
export const Loading: Story = { parameters: { queryData: [] }, beforeEach: pendingApi };
