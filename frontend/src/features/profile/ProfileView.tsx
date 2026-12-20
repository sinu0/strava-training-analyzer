import BarChartIcon from '@mui/icons-material/BarChart';
import BoltIcon from '@mui/icons-material/BoltOutlined';
import EditIcon from '@mui/icons-material/EditOutlined';
import FavoriteIcon from '@mui/icons-material/FavoriteBorderOutlined';
import FitnessCenterIcon from '@mui/icons-material/FitnessCenterOutlined';
import MonitorHeartIcon from '@mui/icons-material/MonitorHeartOutlined';
import { Box, Button, Divider, IconButton, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';

import { EmptyValue, IconBubble, Metric, PageHeader, Panel, StatusList, StatusPill, StatusRow } from '@/ui';

import { profileMessages } from './messages';

import type { EditableThreshold, ProfileViewModel, ThresholdKey } from './profileModel';
import type { SvgIconComponent } from '@mui/icons-material';
import type { ReactNode } from 'react';

/** The hook-driven sections under the hero, each placed in its own panel by the view. */
export interface ProfileSections {
  trainingSummary: ReactNode;
  weeklyVolume: ReactNode;
  activityCalendar: ReactNode;
  mmpTrend: ReactNode;
  records: ReactNode;
  achievements: ReactNode;
  gallery: ReactNode;
}

export interface ProfileViewProps {
  model: ProfileViewModel;
  sections: ProfileSections;
  onEdit: (key: EditableThreshold) => void;
  onWeekSummary: () => void;
  onSeasonWrapped: () => void;
}

export const FULL_ANALYSIS = '/analytics';
const THRESHOLD_ICON: Record<ThresholdKey, SvgIconComponent> = { ftp: BoltIcon, weight: FitnessCenterIcon, lthr: MonitorHeartIcon, hrMax: FavoriteIcon };
const EDIT_LABEL = { ftp: 'dialogs.editFtp', lthr: 'dialogs.editLthr', hrMax: 'dialogs.editHrMax' } as const;

/**
 * The profile on the Today hero + list pattern: scenic header with the streak verdict and the actions, identity with the key
 * numbers, the thresholds list (edit buttons open dialogs); then the sections in panels. Props only — `ProfilePage` maps the hooks.
 */
export default function ProfileView({ model, sections, onEdit, onWeekSummary, onSeasonWrapped }: ProfileViewProps) {
  const t = profileMessages.useT();
  const missing = <EmptyValue label={t('stats.noData')} />;
  const panel = (key: keyof ProfileSections, title: string, description?: string, wide = false) => (
    <Box data-section={key} sx={{ minWidth: 0, gridColumn: wide ? '1 / -1' : undefined, display: 'grid' }}>
      <Panel title={title} description={description}>{sections[key]}</Panel>
    </Box>
  );

  return (
    <Stack spacing={{ xs: 4, md: 5 }}>
      <Box sx={{ display: 'grid', gap: { xs: 4, md: 3 }, alignItems: 'start', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) minmax(0, 1fr)', xl: '300px minmax(0, 1fr) 460px' } }}>
        <Box data-section="header" sx={{ minWidth: 0 }}>
          <PageHeader variant="scenic" title={t('page.title')} description={model.lead} actions={(
            <Box role="group" aria-label={t('page.actionsLabel')} sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              <Button variant="contained" size="small" onClick={onWeekSummary}>{t('page.weekSummary')}</Button>
              <Button component={RouterLink} to={FULL_ANALYSIS} variant="outlined" size="small" startIcon={<BarChartIcon />}>{t('page.fullAnalysis')}</Button>
              <Button variant="outlined" size="small" onClick={onSeasonWrapped}>{t('page.seasonWrapped')}</Button>
            </Box>
          )} />
        </Box>

        <Box data-section="identity" sx={{ minWidth: 0 }}>
          <Box data-testid="profile-hero-identity" sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <IconBubble size="lg" tone="primary" variant="solid">{model.initials}</IconBubble>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="display" component="h2">{model.name}</Typography>
              <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: 'wrap', mt: 0.75 }}>
                <StatusPill size="sm" variant="outline" dot={model.strava.connected} tone={model.strava.connected ? 'success' : 'neutral'} label={model.strava.label} />
                {model.since ? <StatusPill size="sm" variant="outline" tone="neutral" label={model.since} /> : null}
              </Stack>
            </Box>
          </Box>
          <Stack direction="row" useFlexGap role="group" aria-label={t('stats.heroLabel')} divider={<Divider orientation="vertical" flexItem />}
            sx={{ flexWrap: 'wrap', gap: { xs: 3, sm: 4 }, mt: 4 }}>
            {model.hero.map((f) => <Metric key={f.key} variant="hero" size="lg" label={f.label} value={f.value ?? missing} unit={f.unit} />)}
          </Stack>
        </Box>

        <Box data-section="thresholds" sx={{ minWidth: 0, gridColumn: { lg: '1 / -1', xl: 'auto' } }}>
          <StatusList ariaLabel={t('stats.listLabel')}>
            {model.thresholds.map((row) => {
              const Icon = THRESHOLD_ICON[row.key];
              const { key } = row;
              return (
                <StatusRow key={row.key} icon={<Icon />} label={row.label} description={row.description}>
                  {row.value != null ? <Typography variant="h6" component="span">{row.value}</Typography> : <EmptyValue label={t('stats.noData')} showLabel />}
                  {key !== 'weight' ? (
                    <IconButton aria-label={t(EDIT_LABEL[key])} onClick={() => onEdit(key)} size="small" sx={{ ml: 1 }}>
                      <EditIcon fontSize="small" />
                    </IconButton>
                  ) : null}
                </StatusRow>
              );
            })}
          </StatusList>
        </Box>
      </Box>

      <Divider />

      <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' } }}>
        {panel('trainingSummary', t('widgets.trainingSummary'), t('widgets.trainingSummarySubtitle'))}
        {panel('weeklyVolume', t('widgets.weeklyVolume'))}
        {panel('activityCalendar', t('widgets.activityCalendar'), t('widgets.activityCalendarSubtitle'), true)}
        {panel('mmpTrend', t('widgets.mmpTrend'), undefined, true)}
        {panel('records', t('widgets.records'), t('widgets.recordsSubtitle'))}
        {panel('achievements', t('widgets.achievements'))}
        {panel('gallery', t('widgets.gallery'), undefined, true)}
      </Box>
    </Stack>
  );
}
