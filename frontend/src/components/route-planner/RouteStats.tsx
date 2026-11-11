import { Box, Divider, Stack, Typography } from '@mui/material';

import { EmptyValue, Metric } from '@/ui';

import { routePlannerControlsMessages } from './messages';

import type { RoutePreview } from '../../types/route';

type Translator = ReturnType<typeof routePlannerControlsMessages.useT>;

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h === 0) return `${m} min`;
  return `${h}h ${m}min`;
}

function formatCoverage(distance: number | null | undefined, totalDistance: number): string {
  if (!distance || totalDistance <= 0) {
    return '—';
  }
  return `${Math.round((distance / totalDistance) * 100)}%`;
}

function formatRoutingProfile(profile: string, t: Translator): string {
  switch (profile) {
    case 'safety':
      return t('routingProfile.safety');
    case 'shortest':
      return t('routingProfile.shortest');
    case 'gravel':
      return t('routingProfile.gravel');
    case 'trekking':
      return t('routingProfile.trekking');
    case 'hillclimb':
      return t('routingProfile.hillclimb');
    case 'saved-route':
      return t('routingProfile.savedRoute');
    default:
      return profile;
  }
}

export interface RouteStatsProps {
  totalDistance: number;
  totalGain: number;
  estimatedTimeSec: number;
  estimatedTss: number;
  routePreview: RoutePreview | null;
  routeProviderLabel: string | null;
  generationInfo: { sourceName: string } | null;
  showWeather: boolean;
  weatherStopCount: number;
  isRouting: boolean;
}

export default function RouteStats({
  totalDistance,
  totalGain,
  estimatedTimeSec,
  estimatedTss,
  routePreview,
  routeProviderLabel,
  generationInfo,
  showWeather,
  weatherStopCount,
  isRouting,
}: RouteStatsProps) {
  const t = routePlannerControlsMessages.useT();
  const details = routePreview ? [
    routeProviderLabel ? t('stats.routingChip', { label: routeProviderLabel }) : null,
    routePreview.profile ? t('stats.profileChip', { label: formatRoutingProfile(routePreview.profile, t) }) : null,
    t('stats.pavedChip', { value: formatCoverage(routePreview.pavedDistanceM, totalDistance) }),
    t('stats.unpavedChip', { value: formatCoverage(routePreview.unpavedDistanceM, totalDistance) }),
    t('stats.cyclewayChip', { value: formatCoverage(routePreview.cyclewayDistanceM, totalDistance) }),
    t('stats.quietChip', { value: formatCoverage(routePreview.quietDistanceM, totalDistance) }),
    generationInfo ? t('stats.inspirationChip', { name: generationInfo.sourceName }) : null,
  ].filter(Boolean).join(' · ') : null;
  const caption = (text: string, key?: string) => (
    <Typography key={key} variant="body2" sx={{ color: 'text.secondary', mt: 1 }}>{text}</Typography>
  );

  return (
    <Box component="section" aria-label={t('stats.title')}>
      <Stack direction="row" useFlexGap divider={<Divider orientation="vertical" flexItem />} sx={{ flexWrap: 'wrap', gap: { xs: 2, md: 3 } }}>
        <Metric variant="hero" size="lg" label={t('stats.distance')} value={(totalDistance / 1000).toFixed(1)} unit="km" />
        <Metric variant="hero" size="lg" label={t('stats.elevationGain')} value={Math.round(totalGain)} unit="m" />
        <Metric variant="hero" size="lg" label={t('stats.estimatedTime')} value={formatDuration(estimatedTimeSec)} />
        <Metric variant="hero" size="lg" label={t('stats.estimatedTss')}
          value={estimatedTss > 0 ? estimatedTss : <EmptyValue label={t('stats.noTss')} />} />
      </Stack>
      {details ? caption(details) : null}
      {showWeather && weatherStopCount > 0 ? caption(t('stats.weatherHint')) : null}
      {routePreview?.notices?.map((notice) => caption(notice, notice))}
      {isRouting ? caption(t('stats.calculating')) : null}
    </Box>
  );
}
