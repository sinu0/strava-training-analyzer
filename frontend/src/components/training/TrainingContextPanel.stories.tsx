import { trainingContext } from '@/storybook/fixtures/training';
import { withQueryState } from '@/storybook/queryStates';
import type { TrainingContext } from '@/types/trainingContext';

import TrainingContextPanel from './TrainingContextPanel';

import type { Meta, StoryObj } from '@storybook/react-vite';

const key = ['v2', 'training', 'context'];
const emptyContext: TrainingContext = { revision: 0, environment: 'MIXED', availableMinutes: {}, constraints: [] };

/**
 * Form for the athlete's training context: goal (FTP / endurance / consistency / event), deadline,
 * available minutes per weekday, environment and date constraints (blocked days, return to training).
 * Used on the plan page (`features/plan/PlanPage.tsx`, tab "context").
 *
 * No props: `useTrainingContext()` (query key `['v2', 'training', 'context']`) + `useSaveTrainingContext()`.
 * Don't store an empty weekday as 0 — the field is removed, meaning "unknown".
 */
const meta = {
  title: 'Components/training/TrainingContextPanel',
  component: TrainingContextPanel,
  parameters: { queryData: [[key, trainingContext]] },
} satisfies Meta<typeof TrainingContextPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Fresh context: no goal, no availability, no constraints. */
export const Empty: Story = { parameters: { queryData: [[key, emptyContext]] } };

/** Request in flight. */
// a11y todo: aria-progressbar-name — LoadingState's LinearProgress has no accessible name (@/ui defect)
export const Loading: Story = { parameters: { queryData: [], a11y: { test: 'todo' } }, decorators: [withQueryState(key, 'loading')] };

/** Backend unavailable: error with retry. */
export const LoadError: Story = { parameters: { queryData: [] }, decorators: [withQueryState(key, 'error')] };
