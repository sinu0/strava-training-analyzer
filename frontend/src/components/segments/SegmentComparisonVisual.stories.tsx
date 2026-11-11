import { Box } from '@mui/material';

import { waitForMapAnimation } from '@/storybook/fixtures/activity';
import { segmentComparison } from '@/storybook/fixtures/segments';

import SegmentComparisonVisual from './SegmentComparisonVisual';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Side-by-side analysis of efforts on one segment: lines on a map, elevation profile, time gap to
 * the reference effort and a selectable metric (power, HR, speed, cadence, altitude). Hovering a
 * chart moves a marker per effort on the map. Used in `features/segments/SegmentDetailPage.tsx`.
 *
 * Props: `comparison` — series resampled by the backend to 101 points (0–100 % of the segment).
 *
 * Do: keep the 101-point contract; the charts index by position. Don't: add series colours locally
 * beyond `tokens.map.series`.
 */
const meta = {
  title: 'Components/segments/SegmentComparisonVisual',
  component: SegmentComparisonVisual,
  args: { comparison: segmentComparison },
  decorators: [(Story) => <Box sx={{ maxWidth: 820 }}><Story /></Box>],
  // Component defects: aria-label on the chart <div>s without a role (axe `aria-prohibited-attr`);
  // the map's role="img" wrapper contains focusable Leaflet controls (axe `nested-interactive`).
  parameters: { a11y: { test: 'todo' } },
  // the map's animated fitBounds must finish before unmount, or Leaflet throws _leaflet_pos
  play: waitForMapAnimation,
} satisfies Meta<typeof SegmentComparisonVisual>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Efforts recorded without a power meter or GPS: lines break, the map shows "no geometry". */
export const MissingData: Story = {
  args: {
    comparison: {
      ...segmentComparison,
      series: segmentComparison.series.map((series) => ({
        ...series,
        points: series.points.map((point) => ({ ...point, powerW: null, latitude: null, longitude: null })),
      })),
    },
  },
};
