import { fn } from 'storybook/test';

import { useFormDialog } from '@/hooks/useFormDialog';

import WeightGoalDialog from './WeightGoalDialog';

import type { Meta, StoryObj } from '@storybook/react-vite';

type Values = { targetWeightKg: string; targetDate: string };

function OpenDialog({ initial, pending }: { initial: Values; pending: boolean }) {
  const dialog = useFormDialog(initial);
  return <WeightGoalDialog dialog={{ ...dialog, open: true }} pending={pending} onSubmit={fn()} />;
}

/**
 * Form dialog to set or change the weight goal (target kg and date), built on `FormDialog`.
 * Opened from `WeightOverview` and the page header on `features/weight/WeightPage.tsx`.
 *
 * Props: `dialog` (state from `useFormDialog`), `pending`, `onSubmit`. Submit is disabled until both
 * fields are filled. Don't derive the calorie plan here — the backend recomputes it after saving.
 */
const meta = {
  title: 'Components/weight/WeightGoalDialog',
  component: OpenDialog,
  args: { initial: { targetWeightKg: '72', targetDate: '2027-03-01' }, pending: false },
} satisfies Meta<typeof OpenDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
/** Empty form: submit disabled. */
export const Blank: Story = { args: { initial: { targetWeightKg: '', targetDate: '' } } };
export const Saving: Story = { args: { pending: true } };
