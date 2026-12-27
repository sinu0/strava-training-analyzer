import DownloadIcon from '@mui/icons-material/Download';
import FitnessCenterRoundedIcon from '@mui/icons-material/FitnessCenterRounded';
import InsertDriveFileOutlinedIcon from '@mui/icons-material/InsertDriveFileOutlined';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import ShowChartRoundedIcon from '@mui/icons-material/ShowChartRounded';
import WatchOutlinedIcon from '@mui/icons-material/WatchOutlined';
import { Alert, Box, Button, Divider, Stack, Typography } from '@mui/material';

import { EmptyValue, KeyNumbersBand, PageHeader, Panel, PowerProfileThumb, StatusList, StatusPill, StatusRow } from '@/ui';

import { workoutMessages } from './messages';

import type { ScheduledWorkoutModel } from './scheduledWorkoutModel';
import type { ReactNode } from 'react';

export interface ScheduledWorkoutViewProps {
  model: ScheduledWorkoutModel;
  /** Start or resume; the adapter navigates. */
  onStart: () => void;
  starting: boolean;
  startFailed: boolean;
  fitUrl: string;
  zwoUrl: string;
  /** Active workout that blocks the start (`ActiveWorkoutNotice`), with its way out. */
  activeNotice?: ReactNode;
  /** PWA capability notice above the panels. */
  banner?: ReactNode;
}

const GAP = 2;

/**
 * Scheduled workout on the ride detail pattern: header with the start/resume action, key numbers band, the power profile
 * of the immutable snapshot and the delivery panel (FIT/ZWO files, Garmin). Props only — `ScheduledWorkoutPage` maps the queries.
 */
export default function ScheduledWorkoutView({ model, onStart, starting, startFailed, fitUrl, zwoUrl, activeNotice, banner }: ScheduledWorkoutViewProps) {
  const t = workoutMessages.useT();
  const resume = model.resumeExecutionId != null;
  const { garmin } = model;
  return (
    <Stack spacing={GAP}>
      <PageHeader
        icon={<FitnessCenterRoundedIcon />}
        eyebrow={t('scheduled.eyebrow')}
        title={model.title}
        description={model.subtitle}
        actions={(
          <Button variant="contained" size="large" startIcon={resume ? <RestartAltIcon /> : <PlayArrowIcon />}
            disabled={model.blocked || starting} onClick={onStart} sx={{ minHeight: 48 }}>
            {resume ? t('scheduled.resume') : t('scheduled.start')}
          </Button>
        )}
      />
      {banner}
      {startFailed ? <Alert severity="error">{t('scheduled.startError')}</Alert> : null}
      {activeNotice}
      <KeyNumbersBand ariaLabel={t('scheduled.keyNumbers')} items={model.keyNumbers.map((k) => ({
        key: k.key, label: k.label, value: k.value ?? <EmptyValue label={t('scheduled.noValue')} />, tone: k.primary && k.value ? 'primary' : undefined,
      }))} />
      <Box sx={{ display: 'grid', gap: GAP, alignItems: 'start', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) 380px' } }}>
        <Panel title={t('scheduled.profileTitle')} icon={<ShowChartRoundedIcon />} iconTone="primary"
          description={[t('scheduled.immutableSnapshot'), t('scheduled.ftpSnapshot', { hint: t('scheduled.ftpHint') })].join(' · ')}>
          {model.profile.length ? <PowerProfileThumb segments={model.profile} height={160} ariaLabel={model.profileAriaLabel} /> : null}
          {model.description ? (
            <>
              {model.profile.length ? <Divider sx={{ my: 2 }} /> : null}
              <Typography variant="body1">{model.description}</Typography>
            </>
          ) : null}
          {!model.profile.length && !model.description ? <EmptyValue label={t('scheduled.noValue')} showLabel /> : null}
        </Panel>
        <Panel title={t('scheduled.deliveryTitle')} icon={<SendRoundedIcon />} iconTone="primary">
          <StatusList ariaLabel={t('scheduled.deliveryTitle')}>
            <StatusRow icon={<InsertDriveFileOutlinedIcon />} label={t('scheduled.filesLabel')} description={t('scheduled.filesHint')}>
              <Stack spacing={0.5} sx={{ alignItems: 'flex-end' }}>
                <Button component="a" href={fitUrl} startIcon={<DownloadIcon />}>{t('scheduled.downloadFit')}</Button>
                <Button component="a" href={zwoUrl} startIcon={<DownloadIcon />}>{t('scheduled.downloadZwo')}</Button>
              </Stack>
            </StatusRow>
            <StatusRow icon={<WatchOutlinedIcon />} label="Garmin Training API" description={garmin ? garmin.reason ?? undefined : t('scheduled.garminChecking')}>
              {garmin ? (
                <StatusPill size="sm" variant="outline" tone={garmin.available ? 'success' : 'neutral'}
                  label={garmin.available ? t('scheduled.garminAvailable') : t('scheduled.garminUnavailable')} />
              ) : null}
            </StatusRow>
          </StatusList>
        </Panel>
      </Box>
    </Stack>
  );
}
