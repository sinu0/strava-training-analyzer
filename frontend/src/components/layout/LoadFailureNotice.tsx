import { Alert, ButtonBase, Typography } from '@mui/material';
import { useQueryClient, type Query } from '@tanstack/react-query';
import { useCallback, useSyncExternalStore } from 'react';

import { useI18n } from '@/i18n';
import { isRetryableApiError } from '@/utils/errorHandling';

/** Data on the current screen that did not arrive: the server failed or cannot be reached. A 4xx is an answer, screens handle it. */
const failed = (query: Query) => query.isActive() && (query.state.fetchStatus === 'paused'
  || (query.state.status === 'error' && isRetryableApiError(query.state.error)));

/** One line above any screen, so a failed request is not read as "you have no data". */
export default function LoadFailureNotice() {
  const { t } = useI18n();
  const client = useQueryClient();
  const cache = client.getQueryCache();
  const shown = useSyncExternalStore(
    useCallback((notify) => cache.subscribe(notify), [cache]),
    () => cache.getAll().some(failed),
  );
  if (!shown) return null;
  return (
    <Alert severity="warning" sx={{ mb: 2 }}
      // ButtonBase, not Button: Button alone adds 1.6 kB to the initial bundle, which has no room for it
      action={(
        <ButtonBase sx={{ px: 1, minHeight: 40 }} onClick={() => void client.refetchQueries({ predicate: failed })}>
          <Typography variant="button">{t('common.retry')}</Typography>
        </ButtonBase>
      )}>
      {t('common.loadFailure')}
    </Alert>
  );
}
