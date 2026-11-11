import { fewTrainingBlocks, trainingBlocks } from '@/storybook/fixtures/fitness';

import TrainingBlocksCard from './TrainingBlocksCard';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Six-week training blocks (hours, TSS, gym sessions, intensity, fitness change) and Spearman rank
 * associations with their confidence intervals. Part of Analysis → Fitness.
 *
 * Data: `useTrainingBlocks` → `GET /v2/fitness/blocks` (key `['v2','fitness','blocks']`).
 * Built from `@/ui` `Widget`, `StatusPill` and a plain MUI `Table` (scrolls horizontally on phones).
 *
 * Do: keep the "not enough blocks" note until `minBlocks` are measured. Don't: present ρ as causation.
 */
const meta = {
  title: 'Features/fitness/TrainingBlocksCard',
  component: TrainingBlocksCard,
  // a11y todo (component defect): heading-order — a `subtitle2` Typography renders as <h6> right after the Widget title.
  parameters: { a11y: { test: 'todo' }, queryData: [[['v2', 'fitness', 'blocks'], trainingBlocks]] },
} satisfies Meta<typeof TrainingBlocksCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithAssociations: Story = {};

export const NotEnoughBlocks: Story = {
  parameters: { queryData: [[['v2', 'fitness', 'blocks'], fewTrainingBlocks]] },
};
