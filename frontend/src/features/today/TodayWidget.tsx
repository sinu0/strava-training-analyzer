import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import CloudOutlinedIcon from '@mui/icons-material/CloudOutlined';
import DirectionsBikeOutlinedIcon from '@mui/icons-material/DirectionsBikeOutlined';
import EventOutlinedIcon from '@mui/icons-material/EventOutlined';
import FlagOutlinedIcon from '@mui/icons-material/FlagOutlined';
import HotelOutlinedIcon from '@mui/icons-material/HotelOutlined';
import InsightsOutlinedIcon from '@mui/icons-material/InsightsOutlined';
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined';
import ShowChartIcon from '@mui/icons-material/ShowChart';
import { Box, Button, Stack, Typography } from '@mui/material';

import LightweightRoutePreview from '@/components/activity/LightweightRoutePreview';
import { getLocale } from '@/i18n';
import type { DashboardWidget, DashboardWidgetType } from '@/types/uiPreferences';
import { EmptyValue, Metric, PowerProfileThumb, StatusRow, useTokens, type PowerProfileSegment } from '@/ui';

import { todayMessages } from './messages';

import type { TodayResponse } from './types';
import type { NavigateFunction } from 'react-router-dom';

interface TodayWidgetProps {
  widget: DashboardWidget;
  data: TodayResponse;
  navigate: NavigateFunction;
  /** Weeks since the last ride when it counts as a break (see `breakWeeks`). */
  breakWeeks?: number | null;
  /** Power profile of `data.nextTraining`, if its steps are known. */
  nextProfile?: PowerProfileSegment[];
}

/** Widgets that are a whole section (title, hero name, numbers); every other widget is one `StatusRow`. */
const SECTION_TYPES: readonly DashboardWidgetType[] = ['lastActivity'];

export function isTodaySection(type: DashboardWidgetType) {
  return SECTION_TYPES.includes(type);
}

function formatDuration(seconds?: number | null) {
  if (!seconds) return null;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.round((seconds % 3600) / 60);
  return hours > 0 ? `${hours} h ${minutes} min` : `${minutes} min`;
}

function formatNumber(value: number, digits = 1) {
  return new Intl.NumberFormat(getLocale(), { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(value);
}

function LastActivitySection({ title, data, navigate }: { title: string; data: TodayResponse; navigate: NavigateFunction }) {
  const t = todayMessages.useT();
  const tokens = useTokens();
  const activity = data.lastActivity;
  const missing = <EmptyValue label={t('lastActivity.noValue')} />;
  return (
    <Box component="section" aria-label={title}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', color: 'text.secondary' }}>
        <DirectionsBikeOutlinedIcon />
        <Typography component="h2" variant="h6" sx={tokens.type.display}>{title}</Typography>
      </Stack>
      {activity ? (
        <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 3, mt: 1, alignItems: { sm: 'center' } }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography component="p" variant="h3" sx={{ ...tokens.type.display, overflowWrap: 'anywhere' }}>{activity.name}</Typography>
            <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: { xs: 3, md: 4 }, mt: 2 }}>
              <Metric variant="stat" label={t('lastActivity.distance')}
                value={activity.distanceM ? formatNumber(activity.distanceM / 1000) : missing} unit={activity.distanceM ? 'km' : undefined} />
              <Metric variant="stat" label={t('lastActivity.elevationGain')}
                value={activity.elevationGainM ? Math.round(activity.elevationGainM) : missing} unit={activity.elevationGainM ? 'm' : undefined} />
              <Metric variant="stat" label={t('lastActivity.rideTime')} value={formatDuration(activity.movingTimeSec) ?? missing} />
            </Stack>
            <Button endIcon={<ArrowForwardIcon />} onClick={() => navigate(`/activities/${activity.id}`)} sx={{ mt: 2, ml: -1 }}>
              {t('lastActivity.seeDetails')}
            </Button>
          </Box>
          <Box sx={{ width: { xs: '100%', sm: 220 }, flexShrink: 0, borderRadius: `${tokens.radius.control}px`, overflow: 'hidden' }}>
            <LightweightRoutePreview activityName={activity.name} summaryPolyline={activity.summaryPolyline} height={180} />
          </Box>
        </Stack>
      ) : (
        <Box sx={{ mt: 1 }}>
          <Typography variant="body1" sx={{ fontWeight: tokens.type.weight.label }}>{t('lastActivity.planNextTitle')}</Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>{t('lastActivity.planNextDescription')}</Typography>
          <Button endIcon={<ArrowForwardIcon />} onClick={() => navigate('/routes')} sx={{ mt: 1, ml: -1 }}>{t('lastActivity.openRoutes')}</Button>
        </Box>
      )}
    </Box>
  );
}

/**
 * One item of the Today dashboard: `lastActivity` is a section, every other type a `StatusRow`
 * (render rows inside a `StatusList`).
 */
export default function TodayWidget({ widget, data, navigate, breakWeeks = null, nextProfile = [] }: TodayWidgetProps) {
  const t = todayMessages.useT();
  const title = widget.settings.title || t(`widgetTitles.${widget.type}`);

  switch (widget.type) {
    case 'lastActivity':
      return <LastActivitySection title={title} data={data} navigate={navigate} />;

    case 'decision': {
      // Why the hero recommends what it does: evidence first, then the data caveats — calm, never a warning block.
      const reasons = [
        t(`confidence.${data.confidence.level}`),
        ...(data.dataStatus === 'AVAILABLE' ? [] : [t(`status.${data.dataStatus}`)]),
        ...data.evidence.map(item => item.message),
        ...data.confidence.reasons,
      ];
      return (
        <StatusRow icon={<InsightsOutlinedIcon />} label={title}
          description={(reasons.length > 1 ? reasons : [...reasons, t('evidence.empty')]).join(' · ')} />
      );
    }

    case 'recovery': {
      const form = data.load?.form;
      const readiness = form == null ? null
        : form >= 5 ? t('recovery.freshness')
          : form >= -10 ? t('recovery.balance') : t('recovery.recovering');
      const afterBreak = breakWeeks != null && form == null;
      return (
        <StatusRow icon={<HotelOutlinedIcon />} label={title}
          description={afterBreak ? t('recovery.breakDescription')
            : form == null ? t('recovery.missingHistory') : t('recovery.formSummary', { form: formatNumber(form) })}>
          {afterBreak ? <EmptyValue label={t('hero.afterBreak')} showLabel />
            : readiness ? <Typography variant="body1">{readiness}</Typography>
              : <EmptyValue label={t('recovery.noAssessment')} showLabel />}
        </StatusRow>
      );
    }

    case 'load':
      return (
        <StatusRow icon={<LayersOutlinedIcon />} label={title}
          description={data.load
            ? t('load.summary', { ctl: formatNumber(data.load.ctl42), atl: formatNumber(data.load.atl7) })
            : t('load.noHistory')}>
          {data.load
            ? <Typography variant="body1">{t('load.formValue', { form: formatNumber(data.load.form) })}</Typography>
            : <EmptyValue label={t('load.noValue')} />}
        </StatusRow>
      );

    case 'nextWorkout': {
      const next = data.nextTraining;
      if (!next) return <StatusRow icon={<EventOutlinedIcon />} label={title} description={t('nextWorkout.noSession')} />;
      const date = new Date(`${next.date}T12:00:00`).toLocaleDateString(getLocale(), { weekday: 'long', day: 'numeric', month: 'long' });
      const details = [date, next.plannedType,
        next.plannedDurationMin != null ? `${next.plannedDurationMin} min` : null,
        next.plannedTss != null ? `${Math.round(next.plannedTss)} TSS` : null].filter(Boolean).join(' · ');
      return (
        <StatusRow icon={<EventOutlinedIcon />} label={title} description={details} to={`/training/workouts/${next.id}`}>
          {nextProfile.length > 0 ? (
            <Box sx={{ width: { xs: 88, sm: 140 } }}>
              <PowerProfileThumb segments={nextProfile} height={32} ariaLabel={t('hero.profileLabel', { name: next.plannedType })} />
            </Box>
          ) : null}
        </StatusRow>
      );
    }

    case 'weather':
      return <StatusRow icon={<CloudOutlinedIcon />} label={title} description={t('weather.description')} to="/weather" />;

    case 'weeklyVolume':
      return <StatusRow icon={<ShowChartIcon />} label={title} description={t('weeklyVolume.description')} to="/analytics" />;

    default:
      return <StatusRow icon={<FlagOutlinedIcon />} label={title} description={t('goal.description')} to="/training" />;
  }
}
