import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import RouteOutlinedIcon from '@mui/icons-material/RouteOutlined';
import { Box, ButtonBase, Stack, Typography } from '@mui/material';
import { useMemo } from 'react';
import { Link as RouterLink } from 'react-router-dom';

import { toRouteGeometry } from '@/components/activity/LightweightRoutePreview';
import { activityMessages } from '@/components/activity/messages';
import { getLocale } from '@/i18n';
import type { ActivitySummary } from '@/types/activity';
import { EmptyValue, Metric, useTokens } from '@/ui';
import { decodePolyline } from '@/utils/map';

import { historyMessages } from './messages';

function durationLabel(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.round((seconds % 3600) / 60);
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}` : `${minutes}`;
}

/** Small map-less route trace in the accent colour; a calm icon when the ride has no GPS. */
function RouteThumb({ name, polyline }: { name: string; polyline?: string | null }) {
  const tokens = useTokens();
  const t = activityMessages.useT();
  const route = useMemo(() => {
    if (!polyline?.trim()) return null;
    try {
      return toRouteGeometry(decodePolyline(polyline));
    } catch {
      return null;
    }
  }, [polyline]);
  return (
    <Box
      role="img"
      aria-label={route ? t('lightweightRoutePreview.traceAriaLabel', { name }) : t('noRoute')}
      data-testid="history-route-thumb"
      sx={{
        width: { xs: 56, sm: 72 }, height: { xs: 56, sm: 72 }, flexShrink: 0, display: 'grid', placeItems: 'center',
        borderRadius: `${tokens.radius.control}px`, bgcolor: tokens.surfaceSubtle, border: `1px solid ${tokens.surfaceBorder}`,
        color: 'text.secondary',
      }}
    >
      {route ? (
        <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
          <path d={route.path} fill="none" stroke={tokens.chart.primary} strokeWidth="2.4" strokeLinecap="round"
            strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          <circle cx={route.start[0]} cy={route.start[1]} r="5" fill={tokens.chart.primary} />
        </svg>
      ) : <RouteOutlinedIcon aria-hidden sx={{ opacity: 0.5 }} />}
    </Box>
  );
}

/** One ride of the history list: route trace, date, display-italic name and the key numbers; the whole row opens the ride. */
export default function HistoryRideRow({ activity }: { activity: ActivitySummary }) {
  const tokens = useTokens();
  const t = activityMessages.useT();
  const th = historyMessages.useT();
  const decimal = new Intl.NumberFormat(getLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const date = new Date(activity.startedAt);
  const dateLabel = date.toLocaleDateString(getLocale(), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const timeLabel = date.toLocaleTimeString(getLocale(), { hour: '2-digit', minute: '2-digit' });
  const context = [
    activity.primaryBenefit,
    (activity.segmentCount ?? 0) > 0
      ? `${t('listCard.segmentsCount', { count: activity.segmentCount ?? 0 })} · ${t('listCard.newRecordsCount', { count: activity.newRecordCount ?? 0 })}`
      : null,
  ].filter(Boolean).join(' · ');
  const missing = <EmptyValue label={th('row.noData')} />;

  return (
    <li>
      <ButtonBase
        component={RouterLink}
        to={`/activities/${activity.id}`}
        sx={{
          width: '100%', textAlign: 'left', display: 'grid', alignItems: 'center', gap: { xs: 1.5, md: 3 }, py: 2, px: 1,
          gridTemplateColumns: { xs: 'auto minmax(0, 1fr) auto', md: 'auto minmax(0, 1fr) auto auto' },
          gridTemplateAreas: { xs: '"thumb name chevron" "stats stats stats"', md: '"thumb name stats chevron"' },
          borderRadius: `${tokens.radius.control}px`, transition: tokens.transition,
          '&:hover': { bgcolor: tokens.hoverOverlay }, '&.Mui-focusVisible': { boxShadow: tokens.focusRing },
        }}
      >
        <Box sx={{ gridArea: 'thumb' }}><RouteThumb name={activity.name} polyline={activity.summaryPolyline} /></Box>
        <Box sx={{ gridArea: 'name', minWidth: 0 }}>
          <Typography variant="caption" component="p" sx={{ color: 'text.secondary', textTransform: 'capitalize' }}>
            {dateLabel} · {timeLabel}
          </Typography>
          <Typography component="h2" variant="h5" noWrap sx={tokens.type.display}>{activity.name}</Typography>
          {context ? <Typography variant="body2" noWrap sx={{ color: 'text.secondary' }}>{context}</Typography> : null}
        </Box>
        <Stack direction="row" useFlexGap sx={{ gridArea: 'stats', gap: { xs: 2.5, md: 3 }, flexWrap: 'wrap', pl: { xs: 0.5, md: 0 } }}>
          <Metric variant="stat" label={t('listCard.distance')} value={decimal.format(activity.distanceM / 1000)} unit="km" />
          <Metric variant="stat" label={t('listCard.movingTime')} value={durationLabel(activity.movingTimeSec)} unit={activity.movingTimeSec >= 3600 ? 'h' : 'min'} />
          <Metric variant="stat" label={t('listCard.avgPower')} value={activity.avgPowerW ?? missing} unit={activity.avgPowerW != null ? 'W' : undefined} />
          <Metric variant="stat" label={t('listCard.avgHeartRate')} value={activity.avgHeartrate ?? missing} unit={activity.avgHeartrate != null ? 'bpm' : undefined} />
          <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
            <Metric variant="stat" label={t('listCard.elevationGain')} value={activity.elevationGainM != null ? Math.round(activity.elevationGainM) : missing} unit={activity.elevationGainM != null ? 'm' : undefined} />
          </Box>
          {activity.trainingScore != null ? <Metric variant="stat" label={th('row.score')} value={activity.trainingScore} /> : null}
        </Stack>
        <ChevronRightIcon aria-hidden sx={{ gridArea: 'chevron', color: 'text.secondary' }} />
      </ButtonBase>
    </li>
  );
}
