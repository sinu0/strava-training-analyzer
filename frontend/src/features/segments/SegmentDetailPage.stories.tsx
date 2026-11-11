import { Route, Routes } from 'react-router-dom';

import { pendingApi } from '@/storybook/fixtures/pendingApi';
import { DEMO_SEGMENT_ID, segmentComparison, segmentDetail } from '@/storybook/fixtures/segmentsScreens';

import SegmentDetailPage from './SegmentDetailPage';

import type { Meta, StoryObj } from '@storybook/react-vite';

const id = String(DEMO_SEGMENT_ID);

/**
 * Segment detail `/segments/:id` — segment metrics, route map, progress of elapsed time over attempts,
 * and an effort comparison (up to 3 efforts against a reference: time delta, power, HR by distance).
 *
 * Data: `useSegment` → `GET /v2/segments/{id}` (`['v2','segment',id]`); `useSegmentComparison` →
 * `/v2/segments/{id}/comparison` (`['v2','segment',id,'comparison',effortIds,referenceId]`, first effort preselected).
 * Built from `@/ui` `Page`, `Surface`, `Metric`, `LoadingState`/`ErrorState`/`EmptyState`;
 * `components/segments/{SegmentRouteMap,SegmentProgressChart,SegmentComparisonVisual,SegmentRankTrophy}`.
 *
 * Do: cap the comparison at 3 efforts. Don't: lose `?fromActivity=` — it drives the back link.
 */
const meta = {
  title: 'Screens/SegmentDetailPage',
  component: SegmentDetailPage,
  // Unseeded requests stay pending (loading) instead of resolving with the dev server's index.html.
  beforeEach: pendingApi,
  render: () => <Routes><Route path="/segments/:id" element={<SegmentDetailPage />} /></Routes>,
  // a11y todo (component defects): aria-prohibited-attr — chart Boxes in SegmentProgressChart/SegmentComparisonVisual have
  // aria-label without a role; nested-interactive — SegmentRouteMap (role=img) contains focusable map controls; heading-order — h6.
  parameters: {
    a11y: { test: 'todo' },
    layout: 'fullscreen',
    route: `/segments/${id}`,
    queryData: [
      [['v2', 'segment', id], segmentDetail],
      [['v2', 'segment', id, 'comparison', ['effort-1'], 'effort-1'], segmentComparison],
    ],
  },
} satisfies Meta<typeof SegmentDetailPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** A segment ridden once, no comparison yet. */
export const SingleEffort: Story = {
  parameters: {
    queryData: [
      [['v2', 'segment', id], { ...segmentDetail, efforts: segmentDetail.efforts.slice(0, 1) }],
      [['v2', 'segment', id, 'comparison', ['effort-1'], 'effort-1'], segmentComparison],
    ],
  },
};

export const Loading: Story = { parameters: { queryData: [] } };
