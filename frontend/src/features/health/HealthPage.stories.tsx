import { healthQueries } from '@/storybook/fixtures/health';

import HealthPage from './HealthPage';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Health (`/health`, from More), one axis: display-italic title with the recovery description as the verdict line,
 * hero (`ReadinessGauge` with the recovery score | level in display italic, alerts as outline pills), a divided
 * `StatusList` of wellness indicators (HRV, resting HR, sleep, body battery, stress) with neutral trend arrows next to
 * one chart panel (30-day series on swipeable `SegmentedTabs`, accent colour only, neutral reference lines) and the
 * manual-entry form collapsed at the end.
 *
 * Data: `useHealthOverview(30)` → `GET /health/overview` (key `['healthOverview',30]`),
 * `useHealthTimeline(from,to)` → `GET /health/timeline` (key `['healthTimeline',from,to]`, last 30 days
 * from the real today), `useRecoveryStatus` → `GET /health/recovery` (key `['recoveryStatus']`).
 *
 * Adapter `HealthPage` → `buildHealthModel` → `HealthView` (charts: `@/ui` `TrendChart` in a `Panel`).
 *
 * Do: show missing values with `EmptyValue`, never zeros. Don't: colour series or trends outside `tokens.chart`.
 */
const meta = {
  title: 'Screens/HealthPage',
  component: HealthPage,
  parameters: { layout: 'fullscreen', route: '/health', queryData: healthQueries() },
} satisfies Meta<typeof HealthPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** New user: no wellness data synced yet. */
export const Empty: Story = { parameters: { queryData: healthQueries(true) } };

/** Unseeded queries: skeletons. */
export const Loading: Story = { parameters: { queryData: [] } };

export const Phone: Story = { globals: { viewport: { value: 'mobile1' } } };

export const PhoneEmpty: Story = { ...Empty, globals: { viewport: { value: 'mobile1' } } };

export const Light: Story = { globals: { theme: 'light' } };
