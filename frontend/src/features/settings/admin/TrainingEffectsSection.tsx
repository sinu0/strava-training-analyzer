import StarOutlineIcon from '@mui/icons-material/StarOutlineOutlined';
import { Typography } from '@mui/material';

import { ActionRow } from '@/components/settings/SettingsSection';
import { adminMessages } from '@/features/settings/admin/messages';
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
    <Typography variant="body2" color="text.secondary" sx={{ display: { xs: 'none', sm: 'block' } }}>
      {t('dashboard.te.done')} · {t('dashboard.result.success', { count: data.success })} · {t('dashboard.te.total', { total: data.total })}
      {data.failed > 0 ? <Typography component="span" variant="inherit" color="error.main"> · {t('dashboard.te.failedCount', { count: data.failed })}</Typography> : null}
    </Typography>
  ) : null;

  return (
    <ActionRow
      icon={<StarOutlineIcon />}
      label={t('dashboard.teTitle')}
      description={teErrorMessage
        ? <Typography component="span" variant="inherit" role="alert" color="error.main">{t('dashboard.te.error', { message: teErrorMessage })}</Typography>
        : t('dashboard.te.description')}
      actionLabel={pending ? t('dashboard.te.pending') : t('dashboard.te.action')}
      nameWithLabel={false}
      pending={pending}
      value={result}
      onClick={onRecalculate}
    />
  );
}
