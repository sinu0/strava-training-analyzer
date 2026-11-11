import BoltIcon from '@mui/icons-material/BoltOutlined';
import CalculateIcon from '@mui/icons-material/CalculateOutlined';
import DataObjectOutlinedIcon from '@mui/icons-material/DataObjectOutlined';
import HelpOutlineIcon from '@mui/icons-material/HelpOutlineOutlined';
import HistoryIcon from '@mui/icons-material/HistoryOutlined';
import RefreshOutlinedIcon from '@mui/icons-material/RefreshOutlined';
import SyncOutlinedIcon from '@mui/icons-material/SyncOutlined';
import { Box, Button, Divider, Stack, Typography } from '@mui/material';
import { useEffect, useState } from 'react';

import SettingsSection, { ActionRow, SettingsStack } from '@/components/settings/SettingsSection';
import FormModelSection from '@/features/form/FormModelCard';
import { getLocale } from '@/i18n';
import {
  EmptyValue, ErrorState, LoadingState, Metric, Page, ProgressTrack, StatusList, StatusPill, StatusRow, type Tone,
} from '@/ui';

import { dataJobsMessages } from './messages';
import {
  useCreateImportJob,
  useCreateRecalculationJob,
  useDataQualitySummary,
  useLatestProcessingJob,
  useProcessingJob,
  useRetryJob,
} from './useDataJobs';

const importStages = ['FETCH_SUMMARY', 'FETCH_DETAIL', 'REFRESH_PROVENANCE', 'STORE_ACTIVITY', 'CALCULATE_METRICS', 'UPDATE_DAILY', 'DERIVE_INSIGHTS', 'COMPLETE'];
const formModelStages = ['QUEUED', 'ASSESS_QUALITY', 'BUILD_FEATURES', 'TRAIN_SCORE', 'PERSIST', 'HR_MODEL', 'COMPLETE'];
const stagesFor = (jobType: string) => (jobType === 'FORM_MODEL' ? formModelStages : importStages);

export default function DataJobsPage() {
  const t = dataJobsMessages.useT();
  const quality = useDataQualitySummary();
  const refetchQuality = quality.refetch;
  const [jobId, setJobId] = useState<string>();
  const job = useProcessingJob(jobId);
  const latestJob = useLatestProcessingJob();
  const importJob = useCreateImportJob();
  const recalculation = useCreateRecalculationJob();
  const retry = useRetryJob();

  const startImport = (mode: 'RECENT' | 'FULL' | 'POWER_PROVENANCE') => {
    importJob.mutate(mode, { onSuccess: created => setJobId(created.id) });
  };
  const startRecalculation = () => {
    recalculation.mutate(undefined, { onSuccess: created => setJobId(created.id) });
  };
  const activeJob = jobId ? job.data : latestJob.data ?? undefined;
  const stages = activeJob ? stagesFor(activeJob.jobType) : importStages;
  const progress = activeJob ? Math.max(4, ((stages.indexOf(activeJob.stage) + 1) / stages.length) * 100) : 0;
  const waitingForAutomaticRetry = activeJob?.status === 'RETRYABLE'
    && Boolean(activeJob.retryAt)
    && Date.parse(activeJob.retryAt ?? '') > Date.now();
  const automaticRetryScheduled = activeJob?.status === 'RETRYABLE' && Boolean(activeJob.retryAt);
  const busy = activeJob?.status === 'QUEUED' || activeJob?.status === 'RUNNING'
    || automaticRetryScheduled || importJob.isPending || recalculation.isPending || retry.isPending;

  useEffect(() => {
    if (activeJob?.status === 'RETRYABLE' || activeJob?.status === 'COMPLETED') {
      void refetchQuality();
    }
  }, [activeJob?.status, activeJob?.updatedAt, refetchQuality]);

  const statusTone: Tone = activeJob?.status === 'COMPLETED' ? 'success' : activeJob?.status === 'FAILED' ? 'error' : 'primary';
  const q = quality.data;

  return (
    <Page title={t('title')} subtitle={t('subtitle')} maxWidth={1080}>
      <SettingsStack>
        <Box>
          {quality.isLoading ? <LoadingState message={t('quality.loading')} /> : null}
          {quality.isError ? <ErrorState message={t('quality.error')} onRetry={() => void quality.refetch()} /> : null}
          {q ? (
            <>
              <Typography variant="overline" sx={{ color: 'text.secondary', display: 'block', mb: 1 }}>{t('quality.title')}</Typography>
              <Stack direction="row" useFlexGap divider={<Divider orientation="vertical" flexItem />} sx={{ flexWrap: 'wrap', gap: { xs: 2.5, md: 4 } }}>
                <Metric variant="hero" size="xl" label={t('quality.assessed')} value={q.assessedActivities} unit={`/ ${q.totalActivities}`} />
                <Metric variant="hero" size="lg" label={t('quality.available')} value={q.available} />
                <Metric variant="hero" size="lg" label={t('quality.partial')} value={q.partial} />
                <Metric variant="hero" size="lg" label={t('quality.unknown')} value={q.unknown} />
              </Stack>
              {q.unassessed > 0 ? (
                <Typography variant="body2" sx={{ color: 'text.secondary', mt: 1.5 }}>{t('quality.unassessed', { count: q.unassessed })}</Typography>
              ) : null}
            </>
          ) : null}
        </Box>

        {q ? (
          <SettingsSection level="h2" title={t('quality.powerTitle')} description={t('quality.powerDescription')}>
            <StatusList ariaLabel={t('quality.powerTitle')}>
              <StatusRow icon={<BoltIcon />} label={t('quality.measuredPower')}><Count value={q.measuredPowerActivities} /></StatusRow>
              <StatusRow icon={<CalculateIcon />} label={t('quality.estimatedPower')}><Count value={q.estimatedPowerActivities} /></StatusRow>
              <StatusRow icon={<HelpOutlineIcon />} label={t('quality.unknownPowerProvenance')}><Count value={q.unknownPowerProvenanceActivities} /></StatusRow>
            </StatusList>
          </SettingsSection>
        ) : null}

        <SettingsSection level="h2" title={t('run.title')} description={t('run.description')}>
          <Button variant="contained" startIcon={<SyncOutlinedIcon />} disabled={busy} onClick={() => startImport('RECENT')} sx={{ mb: 1.5 }}>
            {t('run.importRecent')}
          </Button>
          <StatusList ariaLabel={t('run.title')}>
            <ActionRow icon={<HistoryIcon />} label={t('run.fullTitle')} description={t('run.fullDescription')}
              actionLabel={t('run.importFull')} nameWithLabel={false} disabled={busy} onClick={() => startImport('FULL')} />
            <ActionRow icon={<BoltIcon />} label={t('run.powerTitle')} description={t('run.powerDescription')}
              actionLabel={t('run.importPowerProvenance')} nameWithLabel={false} disabled={busy} onClick={() => startImport('POWER_PROVENANCE')} />
            <ActionRow icon={<RefreshOutlinedIcon />} label={t('run.recalcTitle')} description={t('run.recalcDescription')}
              actionLabel={t('run.recalculate')} nameWithLabel={false} disabled={busy} onClick={startRecalculation} />
          </StatusList>
          <Typography variant="body2" sx={{ color: 'text.secondary', mt: 1.5 }}>{t('run.powerProvenanceCaption')}</Typography>
        </SettingsSection>

        <SettingsSection level="h2" title={t('job.title')}>
          <StatusList ariaLabel={t('job.title')}>
            {activeJob ? (
              <StatusRow
                icon={<DataObjectOutlinedIcon />}
                label={t('job.attempt', { jobType: activeJob.jobType, attempt: activeJob.attempt })}
                description={t('job.stage', { stage: activeJob.stage })}
              >
                <StatusPill label={t(`job.status.${activeJob.status}`)} tone={statusTone} variant="outline" size="sm" dot />
              </StatusRow>
            ) : (
              <StatusRow icon={<DataObjectOutlinedIcon />} label={t('empty.title')} description={t('empty.description')}>
                <EmptyValue label={t('empty.title')} />
              </StatusRow>
            )}
          </StatusList>
          {activeJob && activeJob.status !== 'COMPLETED' ? (
            <Box sx={{ mt: 1.5 }}>
              <ProgressTrack value={progress} size="xs" tone={activeJob.status === 'FAILED' ? 'error' : 'primary'} ariaLabel={activeJob.stage} />
            </Box>
          ) : null}
          {activeJob?.status === 'RETRYABLE' && activeJob.retryAt ? (
            <Typography variant="body2" sx={{ color: 'text.secondary', mt: 1.5 }}>
              {t('job.retryInfo', { time: new Date(activeJob.retryAt).toLocaleString(getLocale()) })}
            </Typography>
          ) : null}
          {activeJob?.errorMessage ? <Typography role="alert" variant="body2" sx={{ color: 'error.main', mt: 1.5 }}>{activeJob.errorMessage}</Typography> : null}
          {activeJob && activeJob.jobType === 'IMPORT' && (activeJob.status === 'FAILED' || activeJob.status === 'RETRYABLE') ? (
            <Button variant="outlined" sx={{ mt: 1.5 }} disabled={retry.isPending || waitingForAutomaticRetry} onClick={() => retry.mutate(activeJob.id, { onSuccess: updated => setJobId(updated.id) })}>{t('job.retry')}</Button>
          ) : null}
        </SettingsSection>

        <FormModelSection />
      </SettingsStack>
    </Page>
  );
}

function Count({ value }: { value: number }) {
  return <Typography variant="body1" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{value.toLocaleString(getLocale())}</Typography>;
}
