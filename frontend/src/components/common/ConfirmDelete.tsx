import { useState, type ReactNode } from 'react';

import { useI18n } from '@/i18n';

import ConfirmDialog from './ConfirmDialog';

interface ConfirmDeleteProps {
  /** What is being deleted, shown in the question. */
  name: string;
  onConfirm: () => void;
  /** The delete button: calls `ask` instead of deleting. */
  children: (ask: () => void) => ReactNode;
}

/** Puts "Delete “name”?" between a delete button and the deletion. */
export default function ConfirmDelete({ name, onConfirm, children }: ConfirmDeleteProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      {children(() => setOpen(true))}
      <ConfirmDialog open={open} title={t('common.confirmDeleteTitle', { name })} message={t('common.confirmDeleteMessage')} confirmLabel={t('common.delete')}
        onConfirm={() => { setOpen(false); onConfirm(); }} onClose={() => setOpen(false)} />
    </>
  );
}
