import { Box } from '@mui/material';

import { readiness, readinessMissing, weeklySummaries } from '@/storybook/fixtures/profile';

import StoryProgressBar from './StoryProgressBar';
import SummaryStoryContent from './SummaryStoryContent';
import SummaryStoryModal from './SummaryStoryModal';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Instagram-style weekly summary: four auto-advancing slides (week overview, load and readiness, best
 * week by TSS, streak) with a progress bar, arrows/keyboard navigation and pause on hover. Built from
 * `StoryProgressBar` and `SummaryStoryContent` (both internal, shown below). Used by
 * `pages/ProfilePage.tsx` (`<SummaryStoryModal open={storyOpen} weeklySummaries={weekly} readiness=… streak=… />`).
 *
 * Props: `open`, `onClose`, `weeklySummaries` (newest first), `readiness` (optional), `streak`.
 * Do: show missing CTL/ATL/TSB/readiness as "—". Don't: change the slide count without `TOTAL_SLIDES`.
 */
const meta = {
  title: 'Components/profile/SummaryStoryModal',
  component: SummaryStoryModal,
  args: { open: true, onClose: () => undefined, weeklySummaries, readiness, streak: 4 },
  // a11y todo: the Dialog has no aria-labelledby/aria-label (aria-dialog-name).
  parameters: { a11y: { test: 'todo' } },
} satisfies Meta<typeof SummaryStoryModal>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Readiness unknown: the load slide shows "—" instead of numbers. */
export const MissingReadiness: Story = { args: { readiness: readinessMissing } };

export const NoWeeks: Story = { args: { weeklySummaries: [], readiness: undefined, streak: 0 } };

/** Each slide rendered statically (no dialog, no auto-advance). */
export const Slides: Story = {
  parameters: { a11y: { test: 'error' } },
  render: (args) => (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 2 }}>
      {[0, 1, 2, 3].map((slideIndex) => (
        <Box key={slideIndex} sx={{ position: 'relative', height: 460, borderRadius: 4, overflow: 'hidden' }}>
          <Box sx={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 1 }}>
            <StoryProgressBar total={4} current={slideIndex} progress={40} />
          </Box>
          <SummaryStoryContent slideIndex={slideIndex} weeklySummaries={args.weeklySummaries} readiness={args.readiness} streak={args.streak} />
        </Box>
      ))}
    </Box>
  ),
};
