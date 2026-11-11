import { formQueryKeys } from '@/features/form/useForm';
import { activityForm } from '@/storybook/fixtures/form';

import ActivityFormCard from './ActivityFormCard';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Day form of one ride: deviation vs the rider's norm and vs the model, confidence, effort count,
 * and per-segment speed/power deltas (first five, expandable). Shown on the activity detail overview.
 *
 * Data: `useActivityForm(id)` → `GET /v2/form/activities/{id}` (key `['v2','form','activity',id]`).
 * Built from `@/ui` `Widget`, `Metric` (stat row), `StatusList`/`StatusRow` (segments), `StatusPill`.
 *
 * Do: colour only the class pill and deltas. Don't: render without a score — the card returns null on 204.
 */
const meta = {
  title: 'Features/form/ActivityFormCard',
  component: ActivityFormCard,
  args: { activityId: 'demo-ride-1' },
  parameters: { queryData: [[formQueryKeys.activity('demo-ride-1'), activityForm]] },
} satisfies Meta<typeof ActivityFormCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const AfterBreak: Story = {
  parameters: {
    queryData: [[formQueryKeys.activity('demo-ride-1'), {
      ...activityForm,
      summary: { ...activityForm.summary, deviationPct: -4.1, formIndexPct: -3.6, formClass: 'BAD', afterBreak: true },
      efforts: activityForm.efforts?.slice(0, 2),
    }]],
  },
};

/** No score (204): the card renders nothing. */
export const NoScore: Story = {
  parameters: { queryData: [[formQueryKeys.activity('demo-ride-1'), null]] },
};
