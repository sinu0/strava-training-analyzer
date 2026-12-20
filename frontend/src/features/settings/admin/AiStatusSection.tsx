import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import FactCheckIcon from '@mui/icons-material/FactCheckOutlined';
import MemoryIcon from '@mui/icons-material/MemoryOutlined';
import MenuBookIcon from '@mui/icons-material/MenuBookOutlined';
import NotesIcon from '@mui/icons-material/NotesOutlined';
import { Button, CircularProgress, Stack, Typography } from '@mui/material';

import SettingsSection from '@/components/settings/SettingsSection';
import { adminMessages } from '@/features/settings/admin/messages';
import { EmptyValue, StatusList, StatusPill, StatusRow } from '@/ui';
import { getApiErrorMessage } from '@/utils/errorHandling';

export interface AiStatus {
    enabled?: boolean;
    batchEnabled?: boolean;
    batchCron?: string;
    activeProvider?: string | null;
    modelAvailable?: boolean;
    providerStatus?: 'DISABLED' | 'NOT_CONFIGURED' | 'UNAVAILABLE' | 'AVAILABLE';
    knowledgeStatus?: 'DISABLED' | 'UNAVAILABLE' | 'EMPTY' | 'AVAILABLE';
    knowledgeDocuments?: number;
    knowledgeCorpusVersion?: string | null;
    noteQueueStatus?: 'DISABLED' | 'UNAVAILABLE' | 'PAUSED_PROVIDER_UNAVAILABLE' | 'READY';
    noteQueueSuspendedUntil?: string | null;
}

export interface AiBatchResult {
  message: string;
  success: number;
  skipped: number;
  failed: number;
}

export interface AiValidation {
  status: 'UNAVAILABLE' | 'INSUFFICIENT_DATA' | 'AVAILABLE';
  validSamples: number;
  minimumSamples: number;
  meanAccuracy: number | null;
}

export interface AiStatusSectionProps {
  aiStatus: AiStatus | undefined;
  aiValidation: AiValidation | undefined;
  runAiBatchPending: boolean;
  runAiBatchData: AiBatchResult | undefined;
  runAiBatchError: Error | null;
  onRunAiBatch: (skipToday: boolean) => void;
}

/** AI provider, knowledge base, note queue and validation status plus the prediction batch. */
export default function AiStatusSection({
  aiStatus,
  aiValidation,
  runAiBatchPending,
  runAiBatchData,
  runAiBatchError,
  onRunAiBatch,
}: AiStatusSectionProps) {
  const t = adminMessages.useT();
  const runAiBatchErrorMessage = runAiBatchError
    ? getApiErrorMessage(runAiBatchError, runAiBatchError.message)
    : null;

  const providerStatus = aiStatus?.providerStatus
    ?? (aiStatus?.modelAvailable ? 'AVAILABLE' : 'UNAVAILABLE');
  const canRunAi = aiStatus?.enabled === true && providerStatus === 'AVAILABLE';
  const providerLabel = providerStatus === 'AVAILABLE'
    ? t('dashboard.provider.available')
    : providerStatus === 'DISABLED'
      ? t('dashboard.provider.disabled')
      : providerStatus === 'NOT_CONFIGURED'
        ? t('dashboard.provider.notConfigured')
        : t('dashboard.provider.unavailable');
  const knowledgeLabel = aiStatus?.knowledgeStatus === 'AVAILABLE'
    ? t('dashboard.knowledge.ready', {
        details: `${aiStatus.knowledgeDocuments ?? 0}${
          aiStatus.knowledgeCorpusVersion ? `, v ${aiStatus.knowledgeCorpusVersion.slice(0, 8)}` : ''
        }`,
      })
    : aiStatus?.knowledgeStatus === 'EMPTY'
      ? t('dashboard.knowledge.empty')
      : aiStatus?.knowledgeStatus === 'DISABLED'
        ? t('dashboard.knowledge.disabled')
        : t('dashboard.knowledge.unavailable');
  const queueLabel = aiStatus?.noteQueueStatus === 'READY'
    ? t('dashboard.queue.ready')
    : aiStatus?.noteQueueStatus === 'PAUSED_PROVIDER_UNAVAILABLE'
      ? t('dashboard.queue.paused')
      : aiStatus?.noteQueueStatus === 'DISABLED'
        ? t('dashboard.queue.disabled')
        : t('dashboard.queue.unavailable');
  const validationLabel = aiValidation?.status === 'AVAILABLE'
    ? t('dashboard.validation.available', { percent: Math.round((aiValidation.meanAccuracy ?? 0) * 100), samples: aiValidation.validSamples })
    : aiValidation?.status === 'INSUFFICIENT_DATA'
      ? t('dashboard.validation.insufficient', { samples: aiValidation.validSamples, minimum: aiValidation.minimumSamples })
      : t('dashboard.validation.unavailable');
  const batchScheduleLabel = aiStatus?.batchCron === '0 0 3 * * *'
    ? t('dashboard.batch.at3am')
    : aiStatus?.batchCron
      ? t('dashboard.batch.cronLabel', { cron: aiStatus.batchCron })
      : t('dashboard.batch.at3am');

  const value = (ready: boolean, label: string) => (ready
    ? <StatusPill label={label} tone="success" variant="outline" size="sm" dot />
    : <Typography variant="body2" color="text.secondary">{label}</Typography>);

  return (
    <SettingsSection
      title={t('dashboard.aiTitle')}
      description={`${t('dashboard.batch.label')} · ${aiStatus?.batchEnabled === false
        ? t('dashboard.batch.disabled')
        : t('dashboard.batch.auto', { schedule: batchScheduleLabel, provider: aiStatus?.activeProvider ?? '—' })}`}
    >
      <StatusList ariaLabel={t('dashboard.aiTitle')}>
        <StatusRow icon={<MemoryIcon />} label={t('dashboard.rows.provider')}>{value(providerStatus === 'AVAILABLE', providerLabel)}</StatusRow>
        <StatusRow icon={<MenuBookIcon />} label={t('dashboard.rows.knowledge')}>{value(aiStatus?.knowledgeStatus === 'AVAILABLE', knowledgeLabel)}</StatusRow>
        <StatusRow icon={<NotesIcon />} label={t('dashboard.rows.queue')}>{value(aiStatus?.noteQueueStatus === 'READY', queueLabel)}</StatusRow>
        <StatusRow icon={<FactCheckIcon />} label={t('dashboard.rows.validation')}>
          {aiValidation?.status === 'UNAVAILABLE' || !aiValidation
            ? <EmptyValue label={validationLabel} showLabel />
            : value(aiValidation.status === 'AVAILABLE', validationLabel)}
        </StatusRow>
      </StatusList>

      {!!runAiBatchData && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
          <Typography component="strong" variant="subtitle2" color="text.primary">{runAiBatchData.message}</Typography>
          {' · '}{t('dashboard.result.success', { count: runAiBatchData.success })}
          {' · '}{t('dashboard.result.skipped', { count: runAiBatchData.skipped })}
          {runAiBatchData.failed > 0 ? <Typography component="span" variant="inherit" color="error.main">{' · '}{t('dashboard.result.failed', { count: runAiBatchData.failed })}</Typography> : null}
        </Typography>
      )}

      {!!runAiBatchErrorMessage && (
        <Typography role="alert" variant="body2" color="error.main" sx={{ mt: 1.5 }}>
          {t('dashboard.result.error', { message: runAiBatchErrorMessage })}
        </Typography>
      )}

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mt: 2.5 }}>
        <Button
          variant="contained"
          startIcon={runAiBatchPending ? <CircularProgress size={16} color="inherit" /> : <AutoAwesomeIcon />}
          onClick={() => onRunAiBatch(false)}
          disabled={runAiBatchPending || !canRunAi}
        >
          {runAiBatchPending ? t('dashboard.runAllPending') : t('dashboard.runAll')}
        </Button>
        <Button
          variant="outlined"
          onClick={() => onRunAiBatch(true)}
          disabled={runAiBatchPending || !canRunAi}
        >
          {t('dashboard.runMissing')}
        </Button>
      </Stack>
    </SettingsSection>
  );
}
