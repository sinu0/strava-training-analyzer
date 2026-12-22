import { fn } from 'storybook/test';

import ConfirmDialog from './ConfirmDialog';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Small confirmation dialog for destructive or irreversible actions. The confirm button is always
 * the red `contained` one; labels default to the shared "Cancel" / "Confirm" i18n strings.
 *
 * Used by `SyncStatusSection` (clear synced data).
 *
 * Key props: `open`, `title`, `message`, `confirmLabel?`, `cancelLabel?`, `onConfirm`, `onClose`.
 *
 * Do: pass translated `title`/`message` and a verb as `confirmLabel` ("Delete", not "OK").
 * Don't: use it for non-destructive questions or for forms — use a form dialog instead.
 */
const meta = {
  title: 'Components/common/ConfirmDialog',
  component: ConfirmDialog,
  args: {
    open: true,
    title: 'Usunąć dane synchronizacji?',
    message: 'Wszystkie zaimportowane aktywności zostaną usunięte. Tej operacji nie można cofnąć.',
    onConfirm: fn(),
    onClose: fn(),
  },
} satisfies Meta<typeof ConfirmDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const CustomLabels: Story = {
  args: {
    title: 'Delete workout?',
    message: 'The planned workout will be removed from the calendar.',
    confirmLabel: 'Delete',
    cancelLabel: 'Keep',
  },
};
