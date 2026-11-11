import { healthQueries } from '@/storybook/fixtures/health';

import HealthPage from './HealthPage';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Health (`/health`, from More): recovery score with alerts, a divided `StatusList` of wellness indicators
 * (HRV, resting HR, sleep, body battery, stress) with trend arrows, 30-day charts on swipeable `SegmentedTabs` and a manual
 * entry form.
 *
 * Data: `useHealthOverview(30)` → `GET /health/overview` (key `['healthOverview',30]`),
 * `useHealthTimeline(from,to)` → `GET /health/timeline` (key `['healthTimeline',from,to]`, last 30 days
 * from the real today), `useRecoveryStatus` → `GET /health/recovery` (key `['recoveryStatus']`).
 * Built from `@/ui` `Page`, `PageHeader`, `StatusList`, `EmptyValue`, `SegmentedTabs`, `Widget`, `EmptyState`,
 * `SkeletonCard`, `components/common` `SwipeableContent`, `PullToRefreshPanel` and Recharts with `getChartVisuals`.
 *
 * Do: show missing values with `EmptyValue`, never zeros. Don't: colour trends outside the theme tokens.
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
