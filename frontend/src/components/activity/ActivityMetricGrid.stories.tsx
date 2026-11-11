import { demoMetrics } from '@/storybook/fixtures/activity';

import ActivityMetricGrid from './ActivityMetricGrid';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Computed per-activity metrics (TSS, NP, IF, VI, EF, decoupling…) as a `StatusList`: label, one-line
 * explanation, value on the right. Shows at most 8 metrics that have a numeric value. Used by
 * `features/history/ActivityDetailV2Page.tsx`.
 *
 * Props: `metrics` — `ActivityMetricValue[]` straight from the activity detail.
 *
 * Do: add labels, units and descriptions for a new metric in `utils/activityMetricMetadata.ts`.
 * Don't: format values here or show metrics without a value as 0.
 */
const meta = {
  title: 'Components/activity/ActivityMetricGrid',
  component: ActivityMetricGrid,
  args: { metrics: demoMetrics },
} satisfies Meta<typeof ActivityMetricGrid>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Metrics not computed yet (or none with a numeric value). */
export const Empty: Story = { args: { metrics: [{ name: 'power_fade', numericValue: null }] } };

/** Heart-rate-only ride: just the HR metrics. */
export const HeartRateOnly: Story = {
  args: { metrics: [{ name: 'hr_tss', numericValue: 64 }, { name: 'trimp', numericValue: 118 }] },
};
