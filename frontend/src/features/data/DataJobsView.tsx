import BoltIcon from '@mui/icons-material/BoltOutlined';
import CalculateIcon from '@mui/icons-material/CalculateOutlined';
import DataObjectOutlinedIcon from '@mui/icons-material/DataObjectOutlined';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import HelpOutlineIcon from '@mui/icons-material/HelpOutlineOutlined';
import HistoryIcon from '@mui/icons-material/HistoryOutlined';
import PlayCircleOutlineIcon from '@mui/icons-material/PlayCircleOutlined';
import RefreshOutlinedIcon from '@mui/icons-material/RefreshOutlined';
import SyncOutlinedIcon from '@mui/icons-material/SyncOutlined';
import { Box, Button, Divider, Stack, Typography } from '@mui/material';

import { EmptyValue, ErrorState, LoadingState, Metric, PageHeader, Panel, ProgressTrack, StatusList, StatusPill, StatusRow } from '@/ui';

import { dataJobsMessages } from './messages';

import type { JobModel } from './dataJobsModel';
import type { DataQualitySummary, ProcessingJob } from './useDataJobs';
import type { ReactNode } from 'react';

export type ImportMode = 'RECENT' | 'FULL' | 'POWER_PROVENANCE';

export interface DataJobsViewProps {
  quality: { status: 'loading' | 'error' | 'ready'; data?: DataQualitySummary; onRetry: () => void };
  /** Numbers formatted in the screen locale. */
  format: (value: number) => string;
  job?: ProcessingJob;
  model: JobModel;
  /** The scheduled automatic retry, formatted for display. */
  retryTime: string | null;
  onImport: (mode: ImportMode) => void;
  onRecalculate: () => void;
  onRetry: () => void;
  /** The day-form model section (own hooks). */
  formModel: ReactNode;
}

/** Data & jobs `/data` as a divided list: quality numbers, power source, job actions, the latest job, the day-form model. Props only. */
export default function DataJobsView({ quality, format, job, model, retryTime, onImport, onRecalculate, onRetry, formModel }: DataJobsViewProps) {
  const t = dataJobsMessages.useT();
  const q = quality.data;
  const actions = [
    { key: 'full', icon: <HistoryIcon />, label: t('run.fullTitle'), description: t('run.fullDescription'), action: t('run.importFull'), onClick: () => onImport('FULL') },
    { key: 'power', icon: <BoltIcon />, label: t('run.powerTitle'), description: t('run.powerDescription'), action: t('run.importPowerProvenance'), onClick: () => onImport('POWER_PROVENANCE') },
    { key: 'recalc', icon: <RefreshOutlinedIcon />, label: t('run.recalcTitle'), description: t('run.recalcDescription'), action: t('run.recalculate'), onClick: onRecalculate },
  ];
  return (
    <Stack spacing={3}>
      <PageHeader title={t('title')} description={t('subtitle')} />

      <Box data-section="quality">
        <Panel title={t('quality.title')} icon={<FactCheckOutlinedIcon />}>
          {quality.status === 'loading' ? <LoadingState message={t('quality.loading')} /> : null}
          {quality.status === 'error' ? <ErrorState message={t('quality.error')} onRetry={quality.onRetry} /> : null}
          {q ? (
            <>
              <Stack direction="row" useFlexGap divider={<Divider orientation="vertical" flexItem />} sx={{ flexWrap: 'wrap', gap: { xs: 2.5, md: 4 }, py: 1 }}>
                <Metric variant="hero" size="xl" label={t('quality.assessed')} value={q.assessedActivities} unit={`/ ${q.totalActivities}`} />
                <Metric variant="hero" size="lg" label={t('quality.available')} value={q.available} />
                <Metric variant="hero" size="lg" label={t('quality.partial')} value={q.partial} />
                <Metric variant="hero" size="lg" label={t('quality.unknown')} value={q.unknown} />
              </Stack>
              {q.unassessed > 0 ? <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>{t('quality.unassessed', { count: q.unassessed })}</Typography> : null}
            </>
          ) : null}
        </Panel>
      </Box>

      {q ? (
        <Box data-section="power">
          <Panel title={t('quality.powerTitle')} description={t('quality.powerDescription')} icon={<BoltIcon />}>
            <StatusList ariaLabel={t('quality.powerTitle')}>
              <StatusRow icon={<BoltIcon />} label={t('quality.measuredPower')}>{format(q.measuredPowerActivities)}</StatusRow>
              <StatusRow icon={<CalculateIcon />} label={t('quality.estimatedPower')}>{format(q.estimatedPowerActivities)}</StatusRow>
              <StatusRow icon={<HelpOutlineIcon />} label={t('quality.unknownPowerProvenance')}>{format(q.unknownPowerProvenanceActivities)}</StatusRow>
            </StatusList>
          </Panel>
        </Box>
      ) : null}

      <Box data-section="run">
        <Panel title={t('run.title')} description={t('run.description')} icon={<PlayCircleOutlineIcon />}>
          <Button variant="contained" startIcon={<SyncOutlinedIcon />} disabled={model.busy} onClick={() => onImport('RECENT')} sx={{ mt: 0.5, mb: 1.5 }}>{t('run.importRecent')}</Button>
          <StatusList ariaLabel={t('run.title')}>
            {actions.map((row) => (
              <StatusRow key={row.key} icon={row.icon} label={row.label} description={row.description}>
                <Button size="small" variant="outlined" disabled={model.busy} onClick={row.onClick}>{row.action}</Button>
              </StatusRow>
            ))}
          </StatusList>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>{t('run.powerProvenanceCaption')}</Typography>
        </Panel>
      </Box>

      <Box data-section="job">
        <Panel title={t('job.title')} icon={<DataObjectOutlinedIcon />}>
          <StatusList ariaLabel={t('job.title')}>
            {job ? (
              <StatusRow icon={<DataObjectOutlinedIcon />} label={t('job.attempt', { jobType: job.jobType, attempt: job.attempt })} description={t('job.stage', { stage: job.stage })}>
                <StatusPill label={t(`job.status.${job.status}`)} tone={model.tone} variant="outline" size="sm" dot />
              </StatusRow>
            ) : (
              <StatusRow icon={<DataObjectOutlinedIcon />} label={t('empty.title')} description={t('empty.description')}>
                <EmptyValue label={t('empty.title')} />
              </StatusRow>
            )}
          </StatusList>
          {job && model.progress !== null ? (
            <Box sx={{ mt: 1.5 }}><ProgressTrack value={model.progress} size="xs" tone={model.tone} ariaLabel={job.stage} /></Box>
          ) : null}
          {retryTime ? <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>{t('job.retryInfo', { time: retryTime })}</Typography> : null}
          {job?.errorMessage ? <Typography role="alert" variant="body2" color="error" sx={{ mt: 1.5 }}>{job.errorMessage}</Typography> : null}
          {model.retry ? <Button variant="outlined" sx={{ mt: 1.5 }} disabled={model.retry.disabled} onClick={onRetry}>{t('job.retry')}</Button> : null}
        </Panel>
      </Box>

      <Box data-section="form-model">{formModel}</Box>
    </Stack>
  );
}
