import { adminMessages } from '@/features/settings/admin/messages';
import { getLocale } from '@/i18n';
import { StatusPill, type Tone } from '@/ui';

export function formatTimestamp(ts: string | null): string {
  if (!ts) return adminMessages.t('utils.never');
  const d = new Date(ts);
  return d.toLocaleString(getLocale(), {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

/** Job status as a quiet outline pill (dot + tone); unknown statuses read as idle. */
export function StatusChip({ status }: { status: string }) {
  const t = adminMessages.t;
  const config: Record<string, { tone: Tone; label: string }> = {
    completed: { tone: 'success', label: t('utils.status.completed') },
    success: { tone: 'success', label: t('utils.status.success') },
    in_progress: { tone: 'primary', label: t('utils.status.inProgress') },
    rate_limited: { tone: 'warning', label: t('utils.status.rateLimited') },
    failed: { tone: 'error', label: t('utils.status.failed') },
    partial_failure: { tone: 'warning', label: t('utils.status.partialFailure') },
    idle: { tone: 'neutral', label: t('utils.status.idle') },
  };
  const c = config[status.toLowerCase()] ?? config.idle!;
  return <StatusPill label={c.label} tone={c.tone} variant="outline" size="sm" dot />;
}
