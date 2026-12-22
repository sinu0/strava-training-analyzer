import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import WeatherAlgorithmPanel from '@/features/weather/components/WeatherAlgorithmPanel';
import WeatherLocationMenu from '@/features/weather/components/WeatherLocationMenu';
import WeatherStudioMap from '@/features/weather/components/WeatherStudioMap';
import { useAddWeatherLocation, useActivateWeatherLocation, useDeleteWeatherLocation, useRefreshWeatherCache, useWeatherGradient, useWeatherLocations, useWeatherPointGradient } from '@/features/weather/useWeather';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { Page } from '@/ui';
import { localDate } from '@/utils/localDate';
import { adaptWeatherGradientForProfile, defaultWeatherScoringProfile } from '@/utils/weatherScoring';

import { weatherMessages } from './messages';
import { buildWeatherModel, type WeatherPoint } from './weatherModel';
import WeatherView from './WeatherView';

/** Adapter of the weather studio: locations, point forecast and the local scoring profile in, `WeatherView` props out (`buildWeatherModel`). */
export default function WeatherPage() {
  const t = weatherMessages.useT();
  const queryClient = useQueryClient();
  const { data: locations = [] } = useWeatherLocations();
  const addLocation = useAddWeatherLocation();
  const activateLocation = useActivateWeatherLocation();
  const deleteLocation = useDeleteWeatherLocation();
  const refreshCache = useRefreshWeatherCache();
  const [locationMenuAnchor, setLocationMenuAnchor] = useState<HTMLElement | null>(null);
  const activeLocation = locations.find((location) => location.active) ?? locations[0];
  // null until the rider picks a point: the active location loads later and must not be frozen out by a stored default
  const [pickedPoint, setSelectedPoint] = useLocalStorage<WeatherPoint | null>('weather-studio-point-v2', null);
  const selectedPoint = useMemo(() => pickedPoint ?? {
    lat: activeLocation?.latitude ?? 50.0614,
    lon: activeLocation?.longitude ?? 19.9366,
    label: activeLocation?.name ?? t('page.defaultPointLabel'),
  }, [pickedPoint, activeLocation, t]);
  const atActiveLocation = activeLocation != null
    && Math.abs(activeLocation.latitude - selectedPoint.lat) < 0.01 && Math.abs(activeLocation.longitude - selectedPoint.lon) < 0.01;
  const [profile, setProfile] = useLocalStorage('weather-studio-profile-v1', defaultWeatherScoringProfile);

  const { data: activeGradient } = useWeatherGradient(activeLocation?.name);
  const { data: rawPointGradient } = useWeatherPointGradient(selectedPoint.lat, selectedPoint.lon, selectedPoint.label);

  const fromHour = new Date().getHours();
  const model = useMemo(() => buildWeatherModel({
    point: rawPointGradient ? adaptWeatherGradientForProfile(rawPointGradient, profile) : undefined,
    active: activeGradient && !atActiveLocation ? adaptWeatherGradientForProfile(activeGradient, profile) : undefined,
    selected: selectedPoint,
    today: localDate(),
    fromHour,
    t,
  }), [rawPointGradient, profile, activeGradient, atActiveLocation, selectedPoint, t, fromHour]);

  const handleProfileChange = (key: keyof typeof profile, value: number) => {
    setProfile((currentProfile) => ({ ...currentProfile, [key]: value }));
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
      setSelectedPoint({ lat: location.latitude, lon: location.longitude, label: location.name });
    }
    activateLocation.mutate(name);
  };

  return (
    <Page maxWidth={1480}>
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
      <WeatherView
        model={model}
        map={<WeatherStudioMap selectedPoint={selectedPoint} locations={locations} onSelectPoint={setSelectedPoint} />}
        algorithm={<WeatherAlgorithmPanel profile={profile} onChange={handleProfileChange} />}
        onManageLocations={setLocationMenuAnchor}
        onRefresh={handleRefresh}
        refreshing={refreshCache.isPending}
        onSaveLocation={() => addLocation.mutate({ name: selectedPoint.label, lat: selectedPoint.lat, lon: selectedPoint.lon })}
      />
    </Page>
  );
}
