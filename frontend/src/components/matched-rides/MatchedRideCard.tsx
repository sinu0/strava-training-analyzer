import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import { Box, Button, Stack, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';

import { matchedRideCardMessages } from '@/components/matched-rides/messages';
import { useMatchedRide } from '@/hooks/useMatchedRides';
import { getLocale } from '@/i18n';
import type { MatchedRideSummary } from '@/types/matchedRides';
import {
  EmptyValue, ErrorState, LoadingState, SectionHeader, Sparkline, StatusList, StatusPill, StatusRow, useTokens,
} from '@/ui';

interface MatchedRideCardProps { activityId: string }

function speed(value: number) { return value.toLocaleString(getLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
function signed(value: number) { return `${value >= 0 ? '+' : '−'}${speed(Math.abs(value))} km/h`; }

function isRenderableSummary(data: unknown): data is MatchedRideSummary {
  if (data == null || typeof data !== 'object' || Array.isArray(data)) return false;
  const candidate = data as Partial<MatchedRideSummary>;
  return typeof candidate.routeGroupId === 'string'
    && typeof candidate.rideCount === 'number'
    && Number.isFinite(candidate.rideCount)
    && typeof candidate.currentRank === 'number'
    && Number.isFinite(candidate.currentRank)
    && typeof candidate.similarityPercent === 'number'
    && Number.isFinite(candidate.similarityPercent)
    && Array.isArray(candidate.trend);
}

/** Matched-ride section of the activity detail: verdict, speed deltas as rows, trend line, link to the route group. */
export default function MatchedRideCard({ activityId }: MatchedRideCardProps) {
  const query = useMatchedRide(activityId);
  const navigate = useNavigate();
  const tokens = useTokens();
  const t = matchedRideCardMessages.useT();
  if (query.isLoading) return <LoadingState message={t('loading')} />;
  if (query.isError) return <ErrorState message={t('loadError')} onRetry={() => void query.refetch()} />;
  const data = query.data;
  if (!isRenderableSummary(data) || data.rideCount < 2) return null;
  const trend = data.trend.map(point => point.averageSpeedKmh).filter((value): value is number => value != null);
  const delta = (value?: number | null) => (value == null
    ? <EmptyValue label={t('noValue')} />
    : <StatusPill size="sm" variant="outline" tone={value > 0 ? 'success' : 'neutral'} label={signed(value)} />);
  return (
    <Box component="section">
      <SectionHeader
        title={t('title')}
        description={t('summary', { count: data.rideCount, rank: data.currentRank })}
      />
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mb: 1 }}>
        <StatusPill size="sm" variant="outline" label={t('similarity', { percent: data.similarityPercent.toFixed(0) })} />
        {data.directionVariant === 'REVERSE' && <StatusPill size="sm" variant="outline" label={t('reverseDirection')} />}
      </Stack>
      {data.newRecord && data.changeFromPreviousBestKmh != null
        ? <Typography variant="h6" component="p" sx={{ ...tokens.type.display, mb: 0.5 }}>{t('newRecord', { change: signed(data.changeFromPreviousBestKmh) })}</Typography>
        : null}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={3} sx={{ alignItems: { sm: 'center' } }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <StatusList ariaLabel={t('title')}>
            <StatusRow label={t('metricCurrent')}>
              <Typography variant="h6" component="span" sx={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                {data.currentSpeedKmh != null ? `${speed(data.currentSpeedKmh)} km/h` : <EmptyValue label={t('noValue')} />}
              </Typography>
            </StatusRow>
            <StatusRow label={t('metricVsPrevious')}>{delta(data.changeFromPreviousKmh)}</StatusRow>
            <StatusRow label={t('metricVsAverage')}>{delta(data.changeFromAverageKmh)}</StatusRow>
            <StatusRow label={t('metricVsRecord')}>{delta(data.changeFromRecordKmh)}</StatusRow>
          </StatusList>
        </Box>
        {trend.length > 1 ? (
          <Box sx={{ width: { xs: '100%', sm: 200 }, flexShrink: 0, px: 1 }}>
            <Sparkline values={trend} height={72} grid={false} ariaLabel={t('miniChartLabel')} />
          </Box>
        ) : null}
      </Stack>
      <Button endIcon={<ArrowForwardRoundedIcon />} onClick={() => navigate(`/matched-rides/${data.routeGroupId}`)} sx={{ mt: 1 }}>
        {t('viewMatched')}
      </Button>
    </Box>
  );
}
