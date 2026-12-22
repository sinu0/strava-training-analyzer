import { useNavigate } from 'react-router-dom';

import { defineMessages } from '@/i18n';
import { ErrorState } from '@/ui';
import { isRetryableApiError } from '@/utils/errorHandling';

const messages = defineMessages({
  pl: { gone: 'Ta pozycja mogła zostać usunięta albo link jest nieaktualny.', unreachable: 'Serwer nie odpowiada. Spróbuj ponownie za chwilę.' },
  en: { gone: 'It may have been deleted, or the link is out of date.', unreachable: 'The server is not responding. Try again in a moment.' },
});

interface ItemErrorProps {
  error: unknown;
  /** Said when the server answered that there is no such item. */
  missingTitle: string;
  backTo: string;
  backLabel: string;
  onRetry: () => void;
}

/** A screen of one item that has nothing to show: the item is gone (way back) or the server failed (try again). */
export default function ItemError({ error, missingTitle, backTo, backLabel, onRetry }: ItemErrorProps) {
  const t = messages.useT();
  const navigate = useNavigate();
  return isRetryableApiError(error)
    ? <ErrorState message={t('unreachable')} onRetry={onRetry} />
    : <ErrorState title={missingTitle} message={t('gone')} retryLabel={backLabel} onRetry={() => navigate(backTo)} />;
}
