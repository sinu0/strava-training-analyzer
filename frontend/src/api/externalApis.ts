import apiClient from '@/api/client';
import { defineMessages, getLanguage } from '@/i18n';

export interface GeocodingResult {
  name: string;
  latitude: number;
  longitude: number;
  country: string;
  admin1?: string;
}

interface GeocodingApiResponse {
  results?: GeocodingResult[];
}

interface ElevationApiResponse {
  elevations: (number | null)[];
}

const { t } = defineMessages({
  pl: {
    geocodingError: 'Błąd wyszukiwania lokalizacji: {status}',
  },
  en: {
    geocodingError: 'Location search failed: {status}',
  },
});

export async function searchGeocodingLocations(
  query: string,
  signal?: AbortSignal,
): Promise<GeocodingResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}&count=5&language=${getLanguage()}&format=json`;
  const resp = await fetch(url, { signal });

  if (!resp.ok) {
    throw new Error(t('geocodingError', { status: resp.status }));
  }

  const json: GeocodingApiResponse = await resp.json();
  return json.results ?? [];
}

/** Elevation per point from the backend (local Valhalla); `null` = no data for that point. */
export async function lookupElevation(
  points: { lat: number; lng: number }[],
  signal?: AbortSignal,
): Promise<(number | null)[]> {
  if (points.length === 0) return [];

  const { data } = await apiClient.post<ElevationApiResponse>(
    '/v2/elevation',
    { points: points.map((p) => [p.lat, p.lng]) },
    { signal },
  );
  return data.elevations;
}
