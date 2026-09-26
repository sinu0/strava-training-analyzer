import InsightsOutlinedIcon from '@mui/icons-material/InsightsOutlined';
import TrendingDownOutlinedIcon from '@mui/icons-material/TrendingDownOutlined';
import TrendingUpOutlinedIcon from '@mui/icons-material/TrendingUpOutlined';
import { Box, Grid, Link, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';

import { getLocale } from '@/i18n';
import { ChartFrame, EmptyState, ErrorState, LoadingState, StatusPill, Surface, Widget } from '@/ui';

import { formatSignedPct, formTone, toFormClass } from './formFormat';
import FormHistoryChart from './FormHistoryChart';
import { FormModelCard } from './FormModelCard';
import FormValidationCard from './FormValidationCard';
import { formMessages } from './messages';
import { useFormHistory, useFormModel, useTrainFormModel } from './useForm';

import type { ActivityFormSummary } from './types';
import type { ReactNode } from 'react';

function RideList({ title, icon, rides }: { title: string; icon: ReactNode; rides: ActivityFormSummary[] }) {
  const t = formMessages.useT();
  return (
    <Widget title={title} icon={icon}>
      {rides.length === 0 ? (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('panel.noHighlights')}</Typography>
      ) : (
        <Stack spacing={1.25}>
          {rides.map(ride => (
            <Stack key={ride.activityId} direction="row" spacing={1.5} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ minWidth: 0 }}>
                <Link component={RouterLink} to={`/activities/${ride.activityId}`} underline="hover" noWrap sx={{ display: 'block' }}>
                  {ride.activityName ?? ride.activityId}
                </Link>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  {ride.date ? new Date(`${ride.date}T12:00:00Z`).toLocaleDateString(getLocale()) : ''}
                </Typography>
              </Box>
              <StatusPill size="sm" tone={formTone(ride.formClass)} label={t('panel.vsNorm', { value: formatSignedPct(ride.deviationPct) })} />
            </Stack>
          ))}
        </Stack>
      )}
    </Widget>
  );
}

/** Analysis → Form tab: daily form, best/worst rides and the model card. */
export default function FormAnalysisPanel({ from, to }: { from: string; to: string }) {
  const t = formMessages.useT();
  const model = useFormModel();
  const train = useTrainFormModel();
  const trained = Boolean(model.data?.trainedAt);
  const history = useFormHistory(from, to, Boolean(model.data?.enabled) || trained);

  if (model.isLoading) return <LoadingState message={t('panel.loading')} />;
  if (model.isError || !model.data) return <ErrorState message={t('panel.loadError')} onRetry={() => void model.refetch()} />;

  const card = (
    <FormModelCard
      model={model.data}
      training={model.training}
      onTrain={() => train.mutate()}
      trainPending={train.isPending}
      trainError={train.isError}
    />
  );

  if (!trained) {
    return (
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 7 }}>
          <Surface padding="none">
            {model.data.enabled
              ? <EmptyState icon={<InsightsOutlinedIcon />} title={t('panel.notTrainedTitle')} description={t('panel.notTrainedDescription')} />
              : <EmptyState icon={<InsightsOutlinedIcon />} title={t('panel.disabledTitle')} description={t('panel.disabledDescription')} />}
          </Surface>
        </Grid>
        <Grid size={{ xs: 12, md: 5 }}>{card}</Grid>
      </Grid>
    );
  }

  const days = (history.data?.days ?? []).filter(day => day.formIndexPct != null);
  const good = days.filter(day => toFormClass(day.formClass) === 'GOOD').length;
  const bad = days.filter(day => toFormClass(day.formClass) === 'BAD').length;

  return (
    <Grid container spacing={2}>
      <Grid size={12}>
        <ChartFrame
          title={t('panel.chartTitle')}
          subtitle={t('panel.chartSubtitle')}
          icon={<InsightsOutlinedIcon />}
          loading={history.isLoading}
          loadingMessage={t('panel.loading')}
          error={history.isError ? t('panel.loadError') : null}
          onRetry={() => void history.refetch()}
          empty={days.length === 0}
          emptyTitle={t('panel.noDaysTitle')}
          emptyDescription={t('panel.noDaysDescription')}
          action={days.length > 0 ? (
            <Stack direction="row" spacing={0.75} sx={{ flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              <StatusPill size="sm" label={t('panel.daysScored', { count: days.length })} />
              <StatusPill size="sm" tone="success" label={t('panel.goodDays', { count: good })} />
              <StatusPill size="sm" tone="error" label={t('panel.badDays', { count: bad })} />
            </Stack>
          ) : undefined}
        >
          <FormHistoryChart days={days} />
        </ChartFrame>
      </Grid>
      <Grid size={{ xs: 12, md: 4 }}>
        <RideList title={t('panel.best')} icon={<TrendingUpOutlinedIcon />} rides={history.data?.best ?? []} />
      </Grid>
      <Grid size={{ xs: 12, md: 4 }}>
        <RideList title={t('panel.worst')} icon={<TrendingDownOutlinedIcon />} rides={history.data?.worst ?? []} />
      </Grid>
      <Grid size={{ xs: 12, md: 4 }}>{card}</Grid>
      {model.data.validation ? (
        <Grid size={12}><FormValidationCard validation={model.data.validation} /></Grid>
      ) : null}
    </Grid>
  );
}
