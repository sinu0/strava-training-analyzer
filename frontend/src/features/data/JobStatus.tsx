import DataObjectOutlinedIcon from '@mui/icons-material/DataObjectOutlined';
import { Box, Typography } from '@mui/material';

import { ProgressTrack, StatusList, StatusPill, StatusRow } from '@/ui';

import { jobErrorText, jobLabel, stageLabel } from './jobLabels';
import { dataJobsMessages } from './messages';

import type { JobModel } from './dataJobsModel';
import type { ProcessingJob } from './useDataJobs';

export interface JobStatusProps {
  job: ProcessingJob;
  model: JobModel;
  /** The scheduled automatic retry, formatted for display. */
  retryTime: string | null;
}

/** One background job: what it is, its stage, state, progress, scheduled retry and error. */
export default function JobStatus({ job, model, retryTime }: JobStatusProps) {
  const t = dataJobsMessages.useT();
  const stage = stageLabel(job.stage);
  return (
    <>
      <StatusList ariaLabel={t('job.title')}>
        <StatusRow icon={<DataObjectOutlinedIcon />} label={t('job.attempt', { job: jobLabel(job), attempt: job.attempt })} description={t('job.stage', { stage })}>
          <StatusPill label={t(`job.status.${job.status}`)} tone={model.tone} variant="outline" size="sm" dot />
        </StatusRow>
      </StatusList>
      {model.progress !== null ? (
        <Box sx={{ mt: 1.5 }}><ProgressTrack value={model.progress} size="xs" tone={model.tone} ariaLabel={stage} /></Box>
      ) : null}
      {retryTime ? <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>{t('job.retryInfo', { time: retryTime })}</Typography> : null}
      {job.errorMessage ? <Typography role="alert" variant="body2" color="error" sx={{ mt: 1.5 }}>{jobErrorText(job.errorMessage)}</Typography> : null}
    </>
  );
}
