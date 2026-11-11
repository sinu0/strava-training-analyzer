import { forecast, untrustedForecast } from '@/storybook/fixtures/fitness';

import ForecastCard from './ForecastCard';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Next-day cardiac-cost forecast plus the walk-forward MAE of every algorithm against the naive
 * baselines (the champion is highlighted). Part of Analysis → Fitness.
 *
 * Data: `useForecast` → `GET /v2/fitness/forecast` (key `['v2','fitness','forecast']`).
 * Built from `@/ui` `Widget`, `Metric`, `StatusPill`.
 *
 * Do: show the forecast value only when `trusted`. Don't: hide the baselines — the honest comparison is the point.
 */
const meta = {
  title: 'Features/fitness/ForecastCard',
  component: ForecastCard,
  // a11y todo (component defect): heading-order — a `subtitle2` Typography renders as <h6> right after the Widget title.
  parameters: { a11y: { test: 'todo' }, queryData: [[['v2', 'fitness', 'forecast'], forecast]] },
} satisfies Meta<typeof ForecastCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Trusted: Story = {};

/** The model does not beat the baselines: no forecast value, only the comparison. */
export const NotTrusted: Story = {
  parameters: { queryData: [[['v2', 'fitness', 'forecast'], untrustedForecast]] },
};
