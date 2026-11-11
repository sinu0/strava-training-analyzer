import { ANALYSIS_RANGE, analysisQueries, comparisonParams, emptyComparison, periodComparison } from '@/storybook/fixtures/analysis';
import { FITNESS_RANGE, fitnessQueries } from '@/storybook/fixtures/fitness';
import { FORM_RANGE, formQueries } from '@/storybook/fixtures/form';

import AnalysisPage from './AnalysisPage';

import type { Meta, StoryObj } from '@storybook/react-vite';

const range = (from: string, to: string) => `from=${from}&to=${to}`;
const base = `/analytics?${range(ANALYSIS_RANGE.from, ANALYSIS_RANGE.to)}`;
const phone = { viewport: { value: 'mobile1', isRotated: false } };

/**
 * Analysis `/analytics` — title with the date range on the right, `SegmentedTabs`
 * (`?tab=` compare | load | power | form | fitness) and a range kept in the URL (`from`, `to`; default the last 84 days).
 * Compare (Showcase `Analysis`): A/B period pills in the header, CTL of period B (`Sparkline` + `LegendStat`),
 * key differences "A → B" with a relative-change pill (no baseline → `EmptyValue`), power curve A vs B, key durations
 * and rule-based takeaways (`buildConclusions`). Load shows the PMC chart, power the key durations + mean-maximal
 * power curve (both in `ChartFrame`), form and fitness the ML panels.
 *
 * Data: `usePeriodComparison` → `GET /v2/analytics/compare` (`['v2','analytics','compare',params]`),
 * `useLoadAnalytics` → `/v2/analytics/load` (`['v2','analytics','load',from,to]`), `usePowerAnalytics` →
 * `/v2/analytics/power` (`['v2','analytics','power',from,to,includeUnverified]`); form tab `useForm`, fitness tab `useFitness`.
 * Compare also reads load (B) and verified power for A and B (`['v2','analytics','power',from,to,false]`).
 * Built from `@/ui` `Page`, `SegmentedTabs`, `WidgetGrid`, `Widget`, `StatusList`/`StatusRow`, `StatusPill`, `Sparkline`,
 * `LegendStat`, `Metric`, `EmptyValue`, `ChartFrame`, `LoadingState`/`ErrorState`/`EmptyState`; `./ComparisonParts`,
 * `components/PMChart`, `components/PowerCurveChart`, `components/common/PolishDateField`,
 * `features/form/FormAnalysisPanel`, `features/fitness/FitnessPanel`.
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
