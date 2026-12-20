import { fn } from 'storybook/test';

import { useFormDialog } from '@/hooks/useFormDialog';

import AddWeightDialog from './AddWeightDialog';

import type { Meta, StoryObj } from '@storybook/react-vite';

type Values = { weightKg: string; recordedDate: string; notes: string };

function OpenDialog({ initial, pending }: { initial: Values; pending: boolean }) {
  const dialog = useFormDialog(initial);
  return <AddWeightDialog dialog={{ ...dialog, open: true }} pending={pending} onSubmit={fn()} />;
}

/**
 * Form dialog for a new weigh-in (kg, date, notes), built on `FormDialog`. Used on `features/weight/WeightPage.tsx`.
 *
 * Props: `dialog` (state from `useFormDialog`), `pending` (disables submit), `onSubmit`. Submit stays
 * disabled until weight and date are filled. Do keep validation limits (30–300 kg) in sync with the backend.
 */
const meta = {
  title: 'Components/weight/AddWeightDialog',
  component: OpenDialog,
  args: { initial: { weightKg: '75.1', recordedDate: '2026-11-11', notes: '' }, pending: false },
} satisfies Meta<typeof OpenDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
/** Empty form: submit disabled. */
export const Blank: Story = { args: { initial: { weightKg: '', recordedDate: '2026-11-11', notes: '' } } };
export const Saving: Story = { args: { pending: true } };
