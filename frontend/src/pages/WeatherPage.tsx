import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
import RefreshIcon from '@mui/icons-material/Refresh';
import TerrainOutlinedIcon from '@mui/icons-material/TerrainOutlined';
import {
  Alert,
  Box,
  Button,
  Chip,
  Grid,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState, type MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';

import { weatherMessages } from '@/components/weather/messages';
import WeatherAlgorithmPanel from '@/components/weather/WeatherAlgorithmPanel';
import WeatherForecastViews from '@/components/weather/WeatherForecastViews';
import WeatherLocationMenu from '@/components/weather/WeatherLocationMenu';
import WeatherStudioMap from '@/components/weather/WeatherStudioMap';
import WeatherWidgetHeader from '@/components/weather/WeatherWidgetHeader';
import { getCyclistType } from '@/components/weather/weatherWidgetUtils';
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
import { getAppThemeTokens } from '@/theme/theme';
import { Page, PageHeader, Widget } from '@/ui';
import { alphaColor, STATUS_COLORS } from '@/utils/colors';
import {
  buildWeatherComparison,
  buildWeatherDecision,
  defaultWeatherScoringProfile,
  adaptWeatherGradientForProfile,
} from '@/utils/weatherScoring';

export default function WeatherPage() {
  const t = weatherMessages.useT();
  const theme = useTheme();
  const themeTokens = getAppThemeTokens(theme);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: locations = [] } = useWeatherLocations();
  const addLocation = useAddWeatherLocation();
  const activateLocation = useActivateWeatherLocation();
  const deleteLocation = useDeleteWeatherLocation();
  const refreshCache = useRefreshWeatherCache();
  const [locationMenuAnchor, setLocationMenuAnchor] = useState<HTMLElement | null>(null);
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
  const [forecastView, setForecastView] = useLocalStorage<'today' | 'week'>(
    'weather-studio-view-v1',
    'today',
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
  const cyclistType = pointGradient
    ? getCyclistType(
        pointGradient.current.weatherCode,
        pointGradient.current.windSpeed,
        pointGradient.current.temperature,
      )
    : 'cloudy';

  const handleProfileChange = (key: keyof typeof profile, value: number) => {
    setProfile((current) => ({
      ...current,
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

  return (
    <Page breadcrumbs={[{ label: t('page.breadcrumbHome') }, { label: t('page.title') }]}>
      <PageHeader
        eyebrow={t('page.overline')}
        title={<Box component="span" sx={themeTokens.type.display}>{t('page.title')}</Box>}
        description={t('page.subtitle')}
      />
      <Stack spacing={2.5}>
        <Grid container spacing={2.5}>
          {/* Main column — map and forecast */}
          <Grid
            size={{
              xs: 12,
              xl: 8
            }}>
            <Stack spacing={2.5}>
              <Widget
                title={t('page.focusPointTitle')}
                subtitle={t('page.focusPointSubtitle')}
              >
                <Stack spacing={1.5}>
                  <WeatherStudioMap
                    selectedPoint={selectedPoint}
                    locations={locations}
                    onSelectPoint={setSelectedPoint}
                  />
                  <Stack direction="row" spacing={1} useFlexGap sx={{
                    flexWrap: "wrap"
                  }}>
                    <Chip icon={<PlaceOutlinedIcon />} label={selectedPoint.label} />
                    <Chip label={`${selectedPoint.lat.toFixed(4)}, ${selectedPoint.lon.toFixed(4)}`} />
                    {!!comparison && <Chip icon={<TerrainOutlinedIcon />} label={comparison} />}
                  </Stack>
                </Stack>
              </Widget>

              <Widget
                title={t('page.dayWeekTitle')}
                subtitle={t('page.dayWeekSubtitle')}
              >
                {pointGradient ? (
                  <WeatherForecastViews
                    gradient={pointGradient}
                    view={forecastView}
                    onViewChange={setForecastView}
                  />
                ) : (
                  <Typography sx={{
                    color: "text.secondary"
                  }}>{t('page.loadingForecast')}</Typography>
                )}
              </Widget>
            </Stack>
          </Grid>

          {/* Side rail — decision, algorithm, actions */}
          <Grid
            size={{
              xs: 12,
              xl: 4
            }}>
            <Stack
              spacing={2.5}
              sx={{
                position: { xs: 'static', xl: 'sticky' },
                top: { xl: 24 },
                alignSelf: 'flex-start',
              }}
            >
              <Widget
                title={t('page.decisionTitle')}
                subtitle={t('page.decisionSubtitle')}
                action={
                  <Tooltip title={t('page.refreshTooltip')}>
                    <IconButton
                      size="small"
                      onClick={handleRefresh}
                      disabled={refreshCache.isPending}
                    >
                      <RefreshIcon sx={{ fontSize: 18 }} />
                    </IconButton>
                  </Tooltip>
                }
              >
                {pointGradient ? (
                  <Stack spacing={2}>
                    <WeatherWidgetHeader
                      locationName={pointGradient.locationName}
                      weatherDescription={pointGradient.current.weatherDescription}
                      temperature={pointGradient.current.temperature}
                      weatherCode={pointGradient.current.weatherCode}
                      windSpeed={pointGradient.current.windSpeed}
                      precipitation={pointGradient.current.precipitation}
                      outdoorScore={pointGradient.current.outdoorScore}
                      cyclistType={cyclistType}
                      onOpenSettings={(event: MouseEvent<HTMLButtonElement>) => {
                        setLocationMenuAnchor(event.currentTarget);
                      }}
                    />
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
                    {!!decision && (
                      <Alert severity={decision.variant === 'indoor' ? 'warning' : 'success'}>
                        <strong>{decision.title}</strong> — {decision.detail}
                      </Alert>
                    )}
                    <Grid container spacing={1.5}>
                      <Grid
                        size={{
                          xs: 12,
                          sm: 6
                        }}>
                        <Box
                          sx={{
                            p: 1.5,
                            borderRadius: 3,
                            border: '1px solid',
                            borderColor: 'divider',
                            bgcolor: alphaColor(STATUS_COLORS.accent, 0.04),
                          }}
                        >
                          <Typography variant="body2" sx={{ fontWeight: (currentTheme) => getAppThemeTokens(currentTheme).type.weight.label }}>
                            {t('page.bestWindowToday')}
                          </Typography>
                          <Typography variant="h5" sx={{ mt: 0.5 }}>
                            {today?.bestWindowStart ?? '—'} — {today?.bestWindowEnd ?? '—'}
                          </Typography>
                          <Typography variant="body2" sx={{
                            color: "text.secondary"
                          }}>
                            {t('page.score', { score: today?.bestWindowScore ?? 0 })}
                          </Typography>
                        </Box>
                      </Grid>
                      <Grid
                        size={{
                          xs: 12,
                          sm: 6
                        }}>
                        <Box
                          sx={{
                            p: 1.5,
                            borderRadius: 3,
                            border: '1px solid',
                            borderColor: 'divider',
                            bgcolor: alphaColor(STATUS_COLORS.accent, 0.04),
                          }}
                        >
                          <Typography variant="body2" sx={{ fontWeight: (currentTheme) => getAppThemeTokens(currentTheme).type.weight.label }}>
                            {t('page.bestWindowTomorrow')}
                          </Typography>
                          <Typography variant="h5" sx={{ mt: 0.5 }}>
                            {tomorrow?.bestWindowStart ?? '—'} — {tomorrow?.bestWindowEnd ?? '—'}
                          </Typography>
                          <Typography variant="body2" sx={{
                            color: "text.secondary"
                          }}>
                            {t('page.score', { score: tomorrow?.bestWindowScore ?? 0 })}
                          </Typography>
                        </Box>
                      </Grid>
                    </Grid>
                  </Stack>
                ) : (
                  <Typography sx={{
                    color: "text.secondary"
                  }}>{t('page.loadingFullAnalysis')}</Typography>
                )}
              </Widget>

              <Widget
                title={t('page.algorithmTitle')}
                subtitle={t('page.algorithmSubtitle')}
              >
                <WeatherAlgorithmPanel profile={profile} onChange={handleProfileChange} />
              </Widget>

              <Widget
                title={t('page.quickActionsTitle')}
                subtitle={t('page.quickActionsSubtitle')}
              >
                <Stack spacing={1.2}>
                  <Button
                    variant="contained"
                    startIcon={<PlaceOutlinedIcon />}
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
                  <Button
                    variant="outlined"
                    startIcon={<AutoAwesomeIcon />}
                    onClick={() => navigate('/routes?showWeather=1')}
                  >
                    {t('page.openPlannerWithWeather')}
                  </Button>
                </Stack>
              </Widget>
            </Stack>
          </Grid>
        </Grid>
      </Stack>
    </Page>
  );
}
