import { healthQueries } from '@/storybook/fixtures/health';
import { pendingApi } from '@/storybook/fixtures/pendingApi';

import HealthPage from './HealthPage';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Health (`/health`, from More): recovery score with alerts, grouped wellness cards (HRV, resting HR,
 * sleep, body battery, stress) with trend arrows, 30-day charts on swipeable tabs and a manual
 * entry form.
 *
 * Data: `useHealthOverview(30)` → `GET /health/overview` (key `['healthOverview',30]`),
 * `useHealthTimeline(from,to)` → `GET /health/timeline` (key `['healthTimeline',from,to]`, last 30 days
 * from the real today), `useRecoveryStatus` → `GET /health/recovery` (key `['recoveryStatus']`).
 * Built from `@/ui` `Page`, `Widget`, `EmptyState`, `SkeletonCard`, `components/common` `TabsNav`,
 * `SwipeableContent`, `PullToRefreshPanel` and Recharts with `getChartVisuals`.
 *
 * Do: keep "—" for missing values instead of zeros. Don't: colour trends outside the theme tokens.
 */
const meta = {
  title: 'Screens/HealthPage',
  component: HealthPage,
  // a11y todo (component defect): heading-order — card `subtitle*` Typography render as <h6> after the page <h1>;
  // aria-progressbar-name — the recovery score ring and the loading spinner (CircularProgress) have no accessible name.
  parameters: { a11y: { test: 'todo' }, layout: 'fullscreen', route: '/health', queryData: healthQueries() },
} satisfies Meta<typeof HealthPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** New user: no wellness data synced yet. */
export const Empty: Story = { parameters: { queryData: healthQueries(true) } };

/** Unseeded queries: skeletons. */
export const Loading: Story = { parameters: { queryData: [] }, beforeEach: pendingApi };
