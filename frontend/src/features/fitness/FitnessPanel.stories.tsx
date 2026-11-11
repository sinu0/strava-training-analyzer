import { emptyHrModelHistory, FITNESS_RANGE, fitnessQueries } from '@/storybook/fixtures/fitness';

import FitnessPanel from './FitnessPanel';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Analysis → Fitness tab: training state, latest heart-rate model markers (power at 80 % HRmax, τ,
 * LT1/LT2) against a fixed reference period, two trend charts, forecast and training blocks.
 *
 * Data: `useHrModelHistory(from,to)` → `GET /v2/fitness/hr-model` plus the hooks of
 * `TrainingStateCard`, `ForecastCard`, `TrainingBlocksCard` (`useFitness.ts`).
 * Layout: training-state band (hero) → power chart + latest markers list → HR chart + forecast → blocks list.
 * Built from `@/ui` `WidgetGrid`, `Widget`, `StatusList`, `StatusPill`, `ChartFrame` + `useChartVisuals`/`useTokens` (Recharts), `LoadingState`, `ErrorState`.
 *
 * Do: keep series colours from the palette. Don't: plot unreliable days (they are filtered out).
 */
const meta = {
  title: 'Features/fitness/FitnessPanel',
  component: FitnessPanel,
  args: { ...FITNESS_RANGE },
  parameters: { queryData: fitnessQueries() },
} satisfies Meta<typeof FitnessPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Empty: Story = {
  parameters: { queryData: [[['v2', 'fitness', 'hr-model', FITNESS_RANGE.from, FITNESS_RANGE.to], emptyHrModelHistory]] },
};

/** Requests never resolve (default in preview.tsx), so the panel stays loading. */
export const Loading: Story = { parameters: { queryData: [] } };
