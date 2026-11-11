import InsightsOutlinedIcon from '@mui/icons-material/InsightsOutlined';
import SwapVertOutlinedIcon from '@mui/icons-material/SwapVertOutlined';
import { Box, Link, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';

import { getLocale } from '@/i18n';
import {
  ChartFrame, EmptyState, ErrorState, LoadingState, Metric, StatusList, StatusPill, StatusRow, Surface, Widget, WidgetCell,
  WidgetGrid, useTokens,
} from '@/ui';

import { formatSignedPct, formTone, toFormClass } from './formFormat';
import FormHistoryChart from './FormHistoryChart';
import { FormModelCard } from './FormModelCard';
import FormValidationCard from './FormValidationCard';
import { formMessages } from './messages';
import { useFormHistory, useFormModel, useTrainFormModel } from './useForm';

import type { ActivityFormSummary } from './types';

function day(value?: string | null) {
  return value ? new Date(`${value}T12:00:00Z`).toLocaleDateString(getLocale()) : undefined;
}

function RideRows({ title, rides }: { title: string; rides: ActivityFormSummary[] }) {
  const t = formMessages.useT();
  return (
    <Box>
      <Typography variant="subtitle2" component="h3" sx={{ color: 'text.secondary', mt: 1 }}>{title}</Typography>
      {rides.length === 0 ? (
        <Typography variant="body2" sx={{ color: 'text.secondary', py: 1.5 }}>{t('panel.noHighlights')}</Typography>
      ) : (
        <StatusList ariaLabel={title}>
          {rides.map(ride => (
            <StatusRow key={ride.activityId}
              label={
                <Link component={RouterLink} to={`/activities/${ride.activityId}`} color="inherit" underline="hover" noWrap sx={{ display: 'block' }}>
                  {ride.activityName ?? ride.activityId}
                </Link>
              }
              description={day(ride.date)}>
              <StatusPill size="sm" variant="outline" tone={formTone(ride.formClass) === 'success' ? 'success' : 'neutral'}
                label={t('panel.vsNorm', { value: formatSignedPct(ride.deviationPct) })} />
            </StatusRow>
          ))}
        </StatusList>
      )}
    </Box>
  );
}

/** Analysis → Form tab: the latest day as the verdict, daily form chart, best/worst rides, the model and its validity. */
export default function FormAnalysisPanel({ from, to }: { from: string; to: string }) {
  const t = formMessages.useT();
  const tokens = useTokens();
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
      <WidgetGrid>
        <WidgetCell span={7} tablet={12}>
          <Surface padding="none" sx={{ height: '100%' }}>
            {model.data.enabled
              ? <EmptyState icon={<InsightsOutlinedIcon />} title={t('panel.notTrainedTitle')} description={t('panel.notTrainedDescription')} />
              : <EmptyState icon={<InsightsOutlinedIcon />} title={t('panel.disabledTitle')} description={t('panel.disabledDescription')} />}
          </Surface>
        </WidgetCell>
        <WidgetCell span={5} tablet={12}>{card}</WidgetCell>
      </WidgetGrid>
    );
  }

  const days = (history.data?.days ?? []).filter(item => item.formIndexPct != null);
  const good = days.filter(item => toFormClass(item.formClass) === 'GOOD').length;
  const bad = days.filter(item => toFormClass(item.formClass) === 'BAD').length;
  const latest = days[days.length - 1];
  const latestClass = toFormClass(latest?.formClass);

  return (
    <WidgetGrid>
      {latest ? (
        <WidgetCell span={12}>
          <Stack direction={{ xs: 'column', md: 'row' }} sx={{ gap: { xs: 2, md: 5 }, alignItems: { md: 'flex-end' } }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="overline" sx={{ color: tokens.action.primaryInk, display: 'block' }}>
                {t('panel.latestEyebrow', { date: day(latest.date) ?? '' })}
              </Typography>
              <Typography component="h2" variant="h4" sx={tokens.type.display}>{t(`classes.${latestClass}`)}</Typography>
              <Typography variant="body1" sx={{ color: 'text.secondary', mt: 0.5 }}>
                {t('panel.latestVerdict', { value: formatSignedPct(latest.deviationPct) })}
              </Typography>
            </Box>
            <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: { xs: 3, sm: 5 } }}>
              <Metric variant="stat" size="lg" label={t('panel.scoredLabel')} value={days.length} />
              <Metric variant="stat" size="lg" label={t('panel.goodLabel')} value={good} />
              <Metric variant="stat" size="lg" label={t('panel.badLabel')} value={bad} />
            </Stack>
          </Stack>
        </WidgetCell>
      ) : null}
      <WidgetCell span={12}>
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
        >
          <FormHistoryChart days={days} />
        </ChartFrame>
      </WidgetCell>
      <WidgetCell span={7} tablet={12}>
        <Widget title={t('panel.ridesTitle')} icon={<SwapVertOutlinedIcon />}>
          <RideRows title={t('panel.best')} rides={history.data?.best ?? []} />
          <Box sx={{ mt: 2 }}><RideRows title={t('panel.worst')} rides={history.data?.worst ?? []} /></Box>
        </Widget>
      </WidgetCell>
      <WidgetCell span={5} tablet={12}>{card}</WidgetCell>
      {model.data.validation ? (
        <WidgetCell span={12}><FormValidationCard validation={model.data.validation} /></WidgetCell>
      ) : null}
    </WidgetGrid>
  );
}
