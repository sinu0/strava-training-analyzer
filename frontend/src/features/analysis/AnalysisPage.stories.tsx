import { ANALYSIS_RANGE, analysisQueries, comparisonParams, emptyComparison, periodComparison } from '@/storybook/fixtures/analysis';
import { FITNESS_RANGE, fitnessQueries } from '@/storybook/fixtures/fitness';
import { FORM_RANGE, formQueries } from '@/storybook/fixtures/form';

import AnalysisPage from './AnalysisPage';

import type { Meta, StoryObj } from '@storybook/react-vite';

const range = (from: string, to: string) => `from=${from}&to=${to}`;
const base = `/analytics?${range(ANALYSIS_RANGE.from, ANALYSIS_RANGE.to)}`;
const phone = { viewport: { value: 'mobile1', isRotated: false } };

/**
 * Analysis `/analytics` — the hooks adapter around `AnalysisView` (title, period selects, `SegmentedTabs`
 * `?tab=` compare | load | power | form | fitness) and `AnalysisCompareView` (template: `Reference/Screens/Analysis`).
 * Periods live in the URL: B = `from`/`to` (presets 4/6/12 weeks or `range=custom` with date fields; default the last
 * 84 days), A = the previous period of the same length or `base=custom` + `aFrom`/`aTo`; the swap button exchanges them.
 * Compare: load of A and B (`CompareChart`), key differences A → B, power curves A vs B with the 20 min callout,
 * key durations (`DataTable`) and rule-based takeaways — all from `buildCompareModel`. Load shows the PMC chart,
 * power the key durations + mean-maximal power curve, form and fitness the ML panels.
 *
 * Data: `usePeriodComparison` → `GET /v2/analytics/compare` (`['v2','analytics','compare',params]`),
 * `useLoadAnalytics` → `/v2/analytics/load` (`['v2','analytics','load',from,to]`, for A and B), `usePowerAnalytics` →
 * `/v2/analytics/power` (`['v2','analytics','power',from,to,includeUnverified]`); form tab `useForm`, fitness tab `useFitness`.
 * Compare reads verified power only for A and B (`['v2','analytics','power',from,to,false]`).
 *
 * Do: fetch only the active tab; show partial data as a calm note. Don't: mix estimated power into the curve
 * unless the user opts in (that view keeps its warning).
 */
const meta = {
  title: 'Screens/AnalysisPage',
  component: AnalysisPage,
  // Unseeded requests stay pending (loading) instead of resolving with the dev server's index.html.
  parameters: {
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

/** Previous period without rides: the change is a calm dash, not a warning. */
export const NoBaseline: Story = {
  parameters: {
    queryData: [[['v2', 'analytics', 'compare', comparisonParams], {
      ...periodComparison,
      period2: { ...periodComparison.period2, activityCount: 0, totalDistanceM: 0, totalTimeSec: 0, totalElevationM: 0 },
    }]],
  },
};

export const Loading: Story = { parameters: { queryData: [] } };

export const Phone: Story = { globals: phone };
export const Light: Story = { globals: { theme: 'light' } };
export const LightPhone: Story = { globals: { theme: 'light', ...phone } };
export const EmptyPhone: Story = { ...Empty, globals: phone };
export const FitnessPhone: Story = { ...Fitness, globals: phone };
export const FormLight: Story = { ...Form, globals: { theme: 'light' } };
