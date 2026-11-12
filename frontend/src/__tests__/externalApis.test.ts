import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import apiClient from '../api/client';
import { searchGeocodingLocations, lookupElevation } from '../api/externalApis';
import { fetchElevation } from '../hooks/useRoutePlanner';

vi.mock('../api/client', () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.mocked(apiClient.post).mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('searchGeocodingLocations', () => {
  it('returns empty array for short queries', async () => {
    const result = await searchGeocodingLocations('a');
    expect(result).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('calls geocoding API and returns results', async () => {
    const mockResults = [
      { name: 'Warszawa', latitude: 52.23, longitude: 21.01, country: 'Polska' },
    ];
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ results: mockResults }),
    });

    const result = await searchGeocodingLocations('Warszawa');

    expect(fetchMock).toHaveBeenCalledOnce();
    const call = fetchMock.mock.calls[0]!;
    expect(call[0]).toContain('geocoding-api.open-meteo.com');
    expect(call[0]).toContain('name=Warszawa');
    expect(call[0]).toContain('language=pl');
    expect(call[1]).toEqual({ signal: undefined });
    expect(result).toEqual(mockResults);
  });

  it('returns empty array when API returns no results key', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({}),
    });

    const result = await searchGeocodingLocations('xyz');
    expect(result).toEqual([]);
  });

  it('throws on non-200 response', async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 500 });

    await expect(searchGeocodingLocations('Kraków')).rejects.toThrow(
      'Błąd wyszukiwania lokalizacji: 500',
    );
  });

  it('forwards AbortSignal to fetch', async () => {
    const controller = new AbortController();
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ results: [] }),
    });

    await searchGeocodingLocations('test', controller.signal);

    expect(fetchMock.mock.calls[0]![1]).toEqual({ signal: controller.signal });
  });

  it('trims whitespace from query', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ results: [] }),
    });

    await searchGeocodingLocations('  Gdańsk  ');

    const url: string = fetchMock.mock.calls[0]![0] as string;
    expect(url).toContain('name=Gda%C5%84sk');
  });
});

describe('lookupElevation', () => {
  it('returns empty array for empty points', async () => {
    const result = await lookupElevation([]);
    expect(result).toEqual([]);
    expect(apiClient.post).not.toHaveBeenCalled();
  });

  it('posts [lat, lng] pairs to the backend and keeps nulls', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { elevations: [120, null] } });
    const controller = new AbortController();

    const result = await lookupElevation(
      [
        { lat: 52.23, lng: 21.01 },
        { lat: 50.06, lng: 19.94 },
      ],
      controller.signal,
    );

    expect(apiClient.post).toHaveBeenCalledWith(
      '/v2/elevation',
      { points: [[52.23, 21.01], [50.06, 19.94]] },
      { signal: controller.signal },
    );
    expect(result).toEqual([120, null]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('fetchElevation', () => {
  it('returns the elevations when every point has data', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { elevations: [120, 340] } });

    await expect(fetchElevation([[52.23, 21.01], [50.06, 19.94]])).resolves.toEqual([120, 340]);
  });

  it('returns no profile when elevation data is missing', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { elevations: [null, 340] } });

    await expect(fetchElevation([[52.23, 21.01], [50.06, 19.94]])).resolves.toEqual([]);
  });
});
