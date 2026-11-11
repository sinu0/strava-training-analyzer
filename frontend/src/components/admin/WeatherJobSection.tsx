import PlaceIcon from '@mui/icons-material/PlaceOutlined';
import { Box, Button, CircularProgress, Divider, Stack, Typography } from '@mui/material';

import { adminMessages } from '@/components/admin/messages';
import SettingsSection, { SettingsStack } from '@/components/settings/SettingsSection';
import { Metric, StatusList, StatusRow } from '@/ui';

import { StatusChip, formatTimestamp } from './adminUtils';

export interface WeatherLocation {
  id: string;
  name: string;
  active: boolean;
}

export interface WeatherJobStatus {
  status: string;
  lastRunAt: string | null;
  locationsProcessed: number;
  locationsFailed: number;
  errorMessage: string | null;
}

export interface WeatherJobSectionProps {
  weatherJobStatus: WeatherJobStatus | undefined;
  weatherLocations: WeatherLocation[] | undefined;
  refreshWeatherPending: boolean;
  refreshAllWeatherPending: boolean;
  onRefreshWeather: (name: string) => void;
  onRefreshAllWeather: () => void;
}

/** Weather cache job: last-run hero with one primary "refresh all", then the locations as rows with a quiet refresh. */
export default function WeatherJobSection({
  weatherJobStatus,
  weatherLocations,
  refreshWeatherPending,
  refreshAllWeatherPending,
  onRefreshWeather,
  onRefreshAllWeather,
}: WeatherJobSectionProps) {
  const t = adminMessages.useT();
  const failed = weatherJobStatus?.locationsFailed ?? 0;
  return (
    <SettingsStack>
      <Box>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 2, flexWrap: 'wrap', rowGap: 1 }}>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {`${t('weatherJob.schedule')} · ${t('weatherJob.executionTime')} ${formatTimestamp(weatherJobStatus?.lastRunAt ?? null)}`}
          </Typography>
          <StatusChip status={weatherJobStatus?.status ?? 'idle'} />
        </Stack>
        <Stack direction="row" useFlexGap divider={<Divider orientation="vertical" flexItem />} sx={{ flexWrap: 'wrap', gap: { xs: 2.5, md: 4 } }}>
          <Metric variant="hero" size="xl" label={t('weatherJob.locationsProcessed')} value={weatherJobStatus?.locationsProcessed ?? 0} />
          {failed > 0 ? <Metric variant="hero" size="xl" tone="error" label={t('weatherJob.errors')} value={failed} /> : null}
        </Stack>
        {!!weatherJobStatus?.errorMessage && (
          <Typography variant="body2" sx={{ color: 'error.main', mt: 1.5 }}>{weatherJobStatus.errorMessage}</Typography>
        )}
        <Button
          variant="contained"
          startIcon={refreshAllWeatherPending ? <CircularProgress size={16} color="inherit" /> : null}
          onClick={onRefreshAllWeather}
          disabled={refreshAllWeatherPending}
          sx={{ mt: 2.5 }}
        >
          {t('weatherJob.refreshAll')}
        </Button>
      </Box>

      <SettingsSection title={t('weatherJob.locations', { count: weatherLocations?.length ?? 0 })}>
        {weatherLocations && weatherLocations.length > 0 ? (
          <StatusList ariaLabel={t('weatherJob.locations', { count: weatherLocations.length })}>
            {weatherLocations.map((loc) => (
              <StatusRow key={loc.id} icon={<PlaceIcon />} label={loc.name}
                description={loc.active ? t('weatherJob.active') : t('weatherJob.inactive')}>
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  <Button
                    size="small"
                    aria-label={`${t('weatherJob.refreshOne')}: ${loc.name}`}
                    onClick={() => onRefreshWeather(loc.name)}
                    disabled={refreshWeatherPending || refreshAllWeatherPending}
                  >
                    {t('weatherJob.refreshOne')}
                  </Button>
                </Stack>
              </StatusRow>
            ))}
          </StatusList>
        ) : (
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('weatherJob.noLocations')}</Typography>
        )}
      </SettingsSection>
    </SettingsStack>
  );
}
