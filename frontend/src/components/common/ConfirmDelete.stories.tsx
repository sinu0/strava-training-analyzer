import { Button } from '@mui/material';
import { expect, fn, userEvent, within } from 'storybook/test';

import ConfirmDelete from './ConfirmDelete';

import type { Meta, StoryObj } from '@storybook/react-vite';

/** Wraps any delete button: the click asks first, only the red button deletes. Used for saved routes, plans, templates, equipment and sensor periods. */
const meta = {
  title: 'Components/common/ConfirmDelete',
  component: ConfirmDelete,
  args: { name: 'Tyniec loop', onConfirm: fn(), children: (ask) => <Button color="error" onClick={ask}>Kosz</Button> },
} satisfies Meta<typeof ConfirmDelete>;

export default meta;
type Story = StoryObj<typeof meta>;

export const AsksFirst: Story = {
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Kosz' }));
    const dialog = within(await within(document.body).findByRole('dialog'));
    await expect(args.onConfirm).not.toHaveBeenCalled();
    await userEvent.click(dialog.getByRole('button', { name: /^(Usuń|Delete)$/ }));
    await expect(args.onConfirm).toHaveBeenCalledOnce();
  },
};
