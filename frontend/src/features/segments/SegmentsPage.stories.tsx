import { pendingApi } from '@/storybook/fixtures/pendingApi';
import { backfillQueries, emptySegmentPage, segmentFilters, segmentPage } from '@/storybook/fixtures/segmentsScreens';

import SegmentsPage from './SegmentsPage';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Segments `/segments` — searchable list of Strava segments the athlete has ridden (favourites,
 * distance and climb filters, sort), with personal best and attempts, plus the segment/route
 * backfill status and its start button.
 *
 * Data: `useSegments(filters)` → `GET /v2/segments` (`['v2','segments',filters]`); `useBackfillStatus` →
 * `/v2/analysis-data/backfill/{segments,routes}` (`['v2','analysis-backfill',type]`); favourites via `PATCH`.
 * Built from `@/ui` `Page`, `Surface`, `Metric`, `LoadingState`/`ErrorState`/`EmptyState`; MUI form controls.
 *
 * Do: keep filters in the URL. Don't: poll backfill unless it is RUNNING / RATE_LIMITED.
 */
const meta = {
  title: 'Screens/SegmentsPage',
  component: SegmentsPage,
  // Unseeded requests stay pending (loading) instead of resolving with the dev server's index.html.
  beforeEach: pendingApi,
  parameters: {
    layout: 'fullscreen',
    route: '/segments',
    queryData: [[['v2', 'segments', segmentFilters], segmentPage], ...backfillQueries],
  },
} satisfies Meta<typeof SegmentsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** New user: no segments imported yet. */
export const Empty: Story = {
  // a11y todo (component defect): heading-order — the @/ui EmptyState title (subtitle1 → h6) skips levels under the page h1.
  parameters: { a11y: { test: 'todo' }, queryData: [[['v2', 'segments', segmentFilters], emptySegmentPage], ...backfillQueries] },
};

/** Requests never resolve (`pendingApi` in meta), so the list stays loading. */
export const Loading: Story = {
  // a11y todo (component defect): aria-progressbar-name — the @/ui LoadingState progress bar has no accessible name.
  parameters: { a11y: { test: 'todo' }, queryData: [] },
};
