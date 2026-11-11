import { ANALYSIS_RANGE, analysisQueries, comparisonParams, emptyComparison } from '@/storybook/fixtures/analysis';
import { FITNESS_RANGE, fitnessQueries } from '@/storybook/fixtures/fitness';
import { FORM_RANGE, formQueries } from '@/storybook/fixtures/form';
import { pendingApi } from '@/storybook/fixtures/pendingApi';

import AnalysisPage from './AnalysisPage';

import type { Meta, StoryObj } from '@storybook/react-vite';

const range = (from: string, to: string) => `from=${from}&to=${to}`;
const base = `/analytics?${range(ANALYSIS_RANGE.from, ANALYSIS_RANGE.to)}`;

/**
 * Analysis `/analytics` — hero, tabs (`?tab=` compare | load | power | form | fitness) and a date range
 * kept in the URL (`from`, `to`; default the last 84 days). Compare shows this vs the previous period,
 * load the PMC chart (CTL/ATL/TSB), power the mean-maximal power curve, form and fitness the ML panels.
 *
 * Data: `usePeriodComparison` → `GET /v2/analytics/compare` (`['v2','analytics','compare',params]`),
 * `useLoadAnalytics` → `/v2/analytics/load` (`['v2','analytics','load',from,to]`), `usePowerAnalytics` →
 * `/v2/analytics/power` (`['v2','analytics','power',from,to,includeUnverified]`); form tab `useForm`, fitness tab `useFitness`.
 * Built from `@/ui` `Page`, `HeroCard`, `Surface`, `Metric`, `LoadingState`/`ErrorState`/`EmptyState`;
 * `components/PMChart`, `components/PowerCurveChart`, `components/common/PolishDateField`,
 * `features/form/FormAnalysisPanel`, `features/fitness/FitnessPanel`.
 *
 * Do: fetch only the active tab. Don't: mix estimated power into the curve unless the user opts in.
 */
const meta = {
  title: 'Screens/AnalysisPage',
  component: AnalysisPage,
  // Unseeded requests stay pending (loading) instead of resolving with the dev server's index.html.
  beforeEach: pendingApi,
  // a11y todo (component defects): heading-order — the period card date range (h6) and subtitle1/subtitle2 labels in the
  // form/fitness panels render as <h6> after an h2; Loading: aria-progressbar-name — @/ui LoadingState has no accessible name.
  parameters: {
    a11y: { test: 'todo' },
    layout: 'fullscreen',
    route: base,
    queryData: [
      ...analysisQueries,
      ...formQueries(),
      ...fitnessQueries(),
    ],
  },
} satisfies Meta<typeof AnalysisPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Load: Story = { parameters: { route: `${base}&tab=load` } };
export const Power: Story = { parameters: { route: `${base}&tab=power` } };
export const Form: Story = { parameters: { route: `/analytics?tab=form&${range(FORM_RANGE.from, FORM_RANGE.to)}` } };
export const Fitness: Story = { parameters: { route: `/analytics?tab=fitness&${range(FITNESS_RANGE.from, FITNESS_RANGE.to)}` } };

/** New user: no rides in either period. */
export const Empty: Story = {
  parameters: { queryData: [[['v2', 'analytics', 'compare', comparisonParams], emptyComparison]] },
};

export const Loading: Story = { parameters: { queryData: [] } };
