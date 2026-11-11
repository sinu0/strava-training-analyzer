import StarOutlineIcon from '@mui/icons-material/StarOutlineOutlined';
import { Box, Typography } from '@mui/material';

import { adminMessages } from '@/components/admin/messages';
import { ActionRow } from '@/components/settings/SettingsSection';
import { getApiErrorMessage } from '@/utils/errorHandling';

export interface TrainingEffectsSectionProps {
  pending: boolean;
  data: { total: number; success: number; failed: number } | undefined;
  error: Error | null;
  onRecalculate: () => void;
}

/** Recalculates training effects for every activity — one `ActionRow` (place it inside a `StatusList`). */
export default function TrainingEffectsSection({ pending, data, error, onRecalculate }: TrainingEffectsSectionProps) {
  const t = adminMessages.useT();
  const teErrorMessage = error ? getApiErrorMessage(error, error.message) : null;

  const result = data ? (
    <Typography variant="body2" sx={{ color: 'text.secondary', display: { xs: 'none', sm: 'block' } }}>
      {t('dashboard.te.done')} · {t('dashboard.result.success', { count: data.success })} · {t('dashboard.te.total', { total: data.total })}
      {data.failed > 0 ? <Box component="span" sx={{ color: 'error.main' }}> · {t('dashboard.te.failedCount', { count: data.failed })}</Box> : null}
    </Typography>
  ) : null;

  return (
    <ActionRow
      icon={<StarOutlineIcon />}
      label={t('dashboard.teTitle')}
      description={teErrorMessage
        ? <Box component="span" role="alert" sx={{ color: 'error.main' }}>{t('dashboard.te.error', { message: teErrorMessage })}</Box>
        : t('dashboard.te.description')}
      actionLabel={pending ? t('dashboard.te.pending') : t('dashboard.te.action')}
      nameWithLabel={false}
      pending={pending}
      value={result}
      onClick={onRecalculate}
    />
  );
}
