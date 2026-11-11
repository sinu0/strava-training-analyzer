import { fatiguedTrainingState, trainingState } from '@/storybook/fixtures/fitness';

import TrainingStateCard from './TrainingStateCard';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Latest training state (positive adaptation, overreaching, acute fatigue…) with its four signals:
 * cardiac cost, RPE residual, form and wellness. Shown on Today and at the top of Analysis → Fitness.
 *
 * Data: `useLatestTrainingState` → `GET /v2/fitness/state/latest` (key `['v2','fitness','state','latest']`).
 * A flat band (no surface): display-italic title + state pill, the advice as the verdict, four `Metric` stats
 * (`EmptyValue` when a signal is missing). Built from `@/ui` `StatusPill`, `Metric`, `EmptyValue`.
 *
 * Do: keep the state pill as the single coloured element. Don't: show the card before the first
 * assessment — it renders nothing when the endpoint returns 204.
 */
const meta = {
  title: 'Features/fitness/TrainingStateCard',
  component: TrainingStateCard,
  parameters: { queryData: [[['v2', 'fitness', 'state', 'latest'], trainingState]] },
} satisfies Meta<typeof TrainingStateCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const PositiveAdaptation: Story = {};

export const Overreaching: Story = {
  parameters: { queryData: [[['v2', 'fitness', 'state', 'latest'], fatiguedTrainingState]] },
};

/** No assessment yet (204): the card renders nothing. */
export const NoAssessment: Story = {
  parameters: { queryData: [[['v2', 'fitness', 'state', 'latest'], null]] },
};
