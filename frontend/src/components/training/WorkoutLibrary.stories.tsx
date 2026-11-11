import { workoutTemplates } from '@/storybook/fixtures/training';

import WorkoutLibrary from './WorkoutLibrary';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Workout template library: category filter, a grid of `WorkoutTemplateCard`s (internal part, covered
 * here) and `WorkoutDetailDialog` on "details". Used on the plan page (`features/plan/PlanPage.tsx`, tab "library").
 *
 * No props: data from `useWorkoutTemplates(category)` (query key `['workout-templates', category]`).
 * Do add categories in `types/training.ts` (`CATEGORY_LABELS`); don't filter client-side.
 */
const meta = {
  title: 'Components/training/WorkoutLibrary',
  component: WorkoutLibrary,
  parameters: { queryData: [[['workout-templates', undefined], workoutTemplates]] },
} satisfies Meta<typeof WorkoutLibrary>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** No templates yet: empty state with illustration (also shown when the request fails). */
export const Empty: Story = { parameters: { queryData: [[['workout-templates', undefined], []]] } };
