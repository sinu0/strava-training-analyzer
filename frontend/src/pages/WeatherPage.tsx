import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
import RefreshIcon from '@mui/icons-material/Refresh';
import TuneIcon from '@mui/icons-material/Tune';
import { Box, Button, Collapse, Divider, Stack, Typography } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { weatherMessages } from '@/components/weather/messages';
import WeatherAlgorithmPanel from '@/components/weather/WeatherAlgorithmPanel';
import WeatherConditionIcon from '@/components/weather/WeatherConditionIcon';
import { HourlyForecast, WeekForecast } from '@/components/weather/WeatherForecastViews';
import WeatherLocationMenu from '@/components/weather/WeatherLocationMenu';
import WeatherStudioMap from '@/components/weather/WeatherStudioMap';
import {
  useAddWeatherLocation,
  useActivateWeatherLocation,
  useDeleteWeatherLocation,
  useRefreshWeatherCache,
  useWeatherGradient,
  useWeatherLocations,
  useWeatherPointGradient,
} from '@/hooks/useAnalytics';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { Metric, Page, RoundAction, StatusPill, Surface, WidgetCell, WidgetGrid, useTokens } from '@/ui';
import {
  buildWeatherComparison,
  buildWeatherDecision,
  defaultWeatherScoringProfile,
  adaptWeatherGradientForProfile,
} from '@/utils/weatherScoring';

export default function WeatherPage() {
  const t = weatherMessages.useT();
  const tokens = useTokens();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: locations = [] } = useWeatherLocations();
  const addLocation = useAddWeatherLocation();
  const activateLocation = useActivateWeatherLocation();
  const deleteLocation = useDeleteWeatherLocation();
  const refreshCache = useRefreshWeatherCache();
  const [locationMenuAnchor, setLocationMenuAnchor] = useState<HTMLElement | null>(null);
  const [algorithmOpen, setAlgorithmOpen] = useState(false);
  const activeLocation = locations.find((location) => location.active) ?? locations[0];
  const [selectedPoint, setSelectedPoint] = useLocalStorage('weather-studio-point-v1', {
    lat: activeLocation?.latitude ?? 50.0614,
    lon: activeLocation?.longitude ?? 19.9366,
    label: activeLocation?.name ?? t('page.defaultPointLabel'),
  });
  const [profile, setProfile] = useLocalStorage(
    'weather-studio-profile-v1',
    defaultWeatherScoringProfile,
  );

  const { data: activeGradient } = useWeatherGradient(activeLocation?.name);
  const { data: rawPointGradient } = useWeatherPointGradient(
    selectedPoint.lat,
    selectedPoint.lon,
    selectedPoint.label,
  );

  const pointGradient = useMemo(
    () =>
      rawPointGradient
        ? adaptWeatherGradientForProfile(rawPointGradient, profile)
        : undefined,
    [profile, rawPointGradient],
  );

  const decision = pointGradient ? buildWeatherDecision(pointGradient) : null;
  const comparison = buildWeatherComparison(pointGradient, activeGradient);
  const today = pointGradient?.days[0];
  const tomorrow = pointGradient?.days[1];
  const current = pointGradient?.current;

  const handleProfileChange = (key: keyof typeof profile, value: number) => {
    setProfile((currentProfile) => ({
      ...currentProfile,
      [key]: value,
    }));
  };

  const handleRefresh = () => {
    if (activeLocation?.name) {
      refreshCache.mutate(activeLocation.name);
    }
    // Invalidate the point data — it will be refetched from the backend
    queryClient.invalidateQueries({ queryKey: ['weatherPointGradient', selectedPoint.lat, selectedPoint.lon, selectedPoint.label] });
  };

  const handleActivateLocation = (name: string) => {
    const location = locations.find((candidate) => candidate.name === name);
    if (location) {
      setSelectedPoint({
        lat: location.latitude,
        lon: location.longitude,
        label: location.name,
      });
    }
    activateLocation.mutate(name);
  };

  const sectionTitle = { ...tokens.type.display, mb: 1.5 };

  return (
    <Page
        eyebrow={`${t('page.overline')} · ${pointGradient?.locationName ?? selectedPoint.label}`}
      title={t('page.title')}
        subtitle={decision ? `${decision.title}. ${decision.detail}` : t('page.subtitle')}
        actions={(
          <>
            <RoundAction
              variant="outline"
              size="md"
              aria-label={t('widgetHeader.manageLocations')}
              icon={<PlaceOutlinedIcon />}
              onClick={(event) => setLocationMenuAnchor(event.currentTarget)}
            />
            <RoundAction
              variant="outline"
              size="md"
              aria-label={t('page.refreshTooltip')}
              icon={<RefreshIcon />}
              onClick={handleRefresh}
              disabled={refreshCache.isPending}
            />
          </>
        )}
    >
      <WeatherLocationMenu
        anchorEl={locationMenuAnchor}
        open={Boolean(locationMenuAnchor)}
        locations={locations}
        activeLocationName={activeLocation?.name}
        onClose={() => setLocationMenuAnchor(null)}
        onActivateLocation={handleActivateLocation}
        onAddLocation={(name, lat, lon) => {
          addLocation.mutate({ name, lat, lon });
        }}
        onDeleteLocation={(name) => deleteLocation.mutate(name)}
        onRefresh={(name) => refreshCache.mutate(name)}
      />

      <Stack spacing={{ xs: 4, md: 5 }}>
        {/* Hero: current conditions | decision with the best window */}
        {current ? (
        <Stack direction={{ xs: 'column', md: 'row' }} sx={{ gap: { xs: 3, md: 5 }, alignItems: { md: 'center' } }}>
          <Box sx={{ flexShrink: 0 }}>
            <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
              <WeatherConditionIcon code={current.weatherCode} size={56} />
              <Typography component="p" sx={{ ...tokens.type.display, fontSize: { xs: '4rem', md: '5.5rem' }, lineHeight: 1 }}>
                {Math.round(current.temperature)}°
              </Typography>
            </Stack>
            <Typography variant="body1" sx={{ color: 'text.secondary', mt: 1 }}>{current.weatherDescription}</Typography>
            <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 4, mt: 2 }}>
              <Metric variant="stat" label={t('page.wind')} value={Math.round(current.windSpeed)} unit="km/h" />
              <Metric variant="stat" label={t('page.rain')} value={current.precipitation} unit="mm" />
              <Metric variant="stat" label={t('page.outdoorScore')} value={current.outdoorScore} unit="/100" />
            </Stack>
          </Box>
          <Divider orientation="vertical" flexItem sx={{ display: { xs: 'none', md: 'block' } }} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="overline" sx={{ color: tokens.action.primaryInk, display: 'block' }}>{t('page.decisionTitle')}</Typography>
            <Typography component="h2" variant="h3" sx={tokens.type.display}>
              {today?.bestWindowStart
                ? t('page.bestWindowVerdict', { start: today.bestWindowStart, end: today.bestWindowEnd ?? '' })
                : decision?.title}
            </Typography>
            <Typography variant="body1" sx={{ color: 'text.secondary', mt: 0.75 }}>
              {tomorrow?.bestWindowStart
                ? t('page.tomorrowLine', { start: tomorrow.bestWindowStart, end: tomorrow.bestWindowEnd ?? '', score: tomorrow.bestWindowScore })
                : t('page.subtitle')}
            </Typography>
            {current.warnings.length ? (
              <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1, mt: 1.5 }}>
                {current.warnings.map((warning) => <StatusPill key={warning} label={warning} tone="warning" variant="outline" size="sm" />)}
              </Stack>
            ) : null}
            <Button variant="contained" endIcon={<ArrowForwardIcon />} onClick={() => navigate('/routes?showWeather=1')} sx={{ mt: 2.5 }}>
              {t('page.openPlannerWithWeather')}
            </Button>
          </Box>
        </Stack>
        ) : <Typography sx={{ color: 'text.secondary' }}>{t('page.loadingFullAnalysis')}</Typography>}

        {/* Today hour by hour */}
        <Box>
          <Typography component="h2" variant="h5" sx={sectionTitle}>{t('page.hourlyTitle')}</Typography>
          {today ? <HourlyForecast day={today} /> : <Typography sx={{ color: 'text.secondary' }}>{t('page.loadingForecast')}</Typography>}
        </Box>

        {/* Map panel | week list */}
        <WidgetGrid>
          <WidgetCell span={7} tablet={12}>
            <Typography component="h2" variant="h5" sx={sectionTitle}>{t('page.focusPointTitle')}</Typography>
            <Surface padding="none" radius="panel" sx={{ boxShadow: 'none' }}>
              <WeatherStudioMap selectedPoint={selectedPoint} locations={locations} onSelectPoint={setSelectedPoint} />
            </Surface>
            <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1.5, mt: 1.5, alignItems: { sm: 'center' }, justifyContent: 'space-between' }}>
              <Typography variant="body2" sx={{ color: 'text.secondary', minWidth: 0 }}>
                {selectedPoint.label} · {selectedPoint.lat.toFixed(4)}, {selectedPoint.lon.toFixed(4)}
                {comparison ? ` · ${comparison}` : ''}
              </Typography>
              <Button
                variant="outlined"
                startIcon={<PlaceOutlinedIcon />}
                sx={{ flexShrink: 0 }}
                onClick={() =>
                  addLocation.mutate({
                    name: selectedPoint.label,
                    lat: selectedPoint.lat,
                    lon: selectedPoint.lon,
                  })
                }
              >
                {t('page.saveAsLocation')}
              </Button>
            </Stack>
            <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.5 }}>{t('page.focusPointSubtitle')}</Typography>
          </WidgetCell>
          <WidgetCell span={5} tablet={12}>
            <Typography component="h2" variant="h5" sx={sectionTitle}>{t('page.weekTitle')}</Typography>
            {pointGradient ? <WeekForecast days={pointGradient.days} /> : <Typography sx={{ color: 'text.secondary' }}>{t('page.loadingForecast')}</Typography>}
          </WidgetCell>
        </WidgetGrid>

        {/* Secondary: scoring profile */}
        <Box>
          <Button
            variant="text"
            startIcon={<TuneIcon />}
            endIcon={algorithmOpen ? <ExpandLessIcon /> : <ExpandMoreIcon />}
            aria-expanded={algorithmOpen}
            aria-controls="weather-algorithm"
            onClick={() => setAlgorithmOpen((open) => !open)}
          >
            {t('page.algorithmTitle')}
          </Button>
          <Typography variant="body2" sx={{ color: 'text.secondary', ml: 1 }}>
            {t('page.algorithmSubtitle')}
          </Typography>
          <Collapse in={algorithmOpen} id="weather-algorithm">
            <Box sx={{ mt: 2.5, maxWidth: 1000 }}>
              <WeatherAlgorithmPanel profile={profile} onChange={handleProfileChange} />
            </Box>
          </Collapse>
        </Box>
      </Stack>
    </Page>
  );
}
