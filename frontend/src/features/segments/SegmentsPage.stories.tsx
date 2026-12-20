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
 * Adapter → `SegmentsView` (props only, `Reference/Screens/Segments`) built from `@/ui` `PageHeader`, `SearchField`, `FilterSelect`,
 * `StatusList` (backfill rows), `DataTable` (segments), `Panel`; rows from `toSegmentRows` (`segmentsModel.ts`).
 *
 * Do: keep filters in the URL; the favourite button sits above the row's stretched link (z-index), so the star toggles and the row opens. Don't: poll backfill unless it is RUNNING / RATE_LIMITED.
 */
const meta = {
  title: 'Screens/SegmentsPage',
  component: SegmentsPage,
  // Unseeded requests stay pending (loading) instead of resolving with the dev server's index.html.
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
  parameters: { queryData: [[['v2', 'segments', segmentFilters], emptySegmentPage], ...backfillQueries] },
};

/** Requests never resolve (default in preview.tsx), so the list stays loading. */
export const Loading: Story = {
  parameters: { queryData: [] },
};

export const Phone: Story = { globals: { viewport: { value: 'mobile1' } } };

export const PhoneEmpty: Story = { ...Empty, globals: { viewport: { value: 'mobile1' } } };

export const Light: Story = { globals: { theme: 'light' } };
