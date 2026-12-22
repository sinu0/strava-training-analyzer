import { TextField } from '@mui/material';
import { fn } from 'storybook/test';

import FormDialog from './FormDialog';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Dialog whose body is a `<form>`: Enter submits, the submit button is `type="submit"` and the
 * cancel button uses the shared "Cancel" label by default.
 *
 * Used by `AddWeightDialog` and `WeightGoalDialog` (features/weight/components).
 *
 * Key props: `open`, `title`, `submitLabel`, `disableSubmit`, `onSubmit` (call `preventDefault`),
 * `onClose`, `maxWidth`, `children` (the fields).
 *
 * Do: validate in the parent and drive `disableSubmit`. Don't: put a second submit button inside
 * `children` or use it for a yes/no question (that is `ConfirmDialog`).
 */
const meta = {
  title: 'Components/weight/FormDialog',
  component: FormDialog,
  args: {
    open: true,
    title: 'Dodaj pomiar wagi',
    submitLabel: 'Zapisz',
    disableSubmit: false,
    maxWidth: 'xs',
    onSubmit: fn((event: { preventDefault: () => void }) => event.preventDefault()),
    onClose: fn(),
    children: <TextField fullWidth margin="dense" label="Waga (kg)" type="number" defaultValue="72.4" />,
  },
} satisfies Meta<typeof FormDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Submit stays disabled until the parent's validation passes. */
export const SubmitDisabled: Story = {
  args: {
    disableSubmit: true,
    children: <TextField fullWidth margin="dense" label="Waga (kg)" type="number" error helperText="Podaj wartość 30–250 kg" />,
  },
};
