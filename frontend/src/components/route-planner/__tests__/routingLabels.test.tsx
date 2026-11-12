import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { setRuntimeLanguage } from '@/i18n/runtime';

import { formatRoutingNotice, formatRoutingProfile, routePlannerControlsMessages } from '../messages';
import RouteStats from '../RouteStats';

const { t } = routePlannerControlsMessages;

afterEach(() => setRuntimeLanguage('pl'));

describe('formatRoutingProfile', () => {
  it('labels Valhalla profiles, the -shortest variant and alternatives', () => {
    expect(formatRoutingProfile('road', t)).toBe('Szosowo');
    expect(formatRoutingProfile('hybrid#1', t)).toBe('Uniwersalnie');
    expect(formatRoutingProfile('mountain-shortest#2', t)).toBe('Terenowo, najkrócej');
  });

  it('keeps BRouter labels and strips the alternative suffix', () => {
    expect(formatRoutingProfile('safety#1', t)).toBe('Spokojniej / ścieżki');
    expect(formatRoutingProfile('shortest', t)).toBe('Najkrócej');
    expect(formatRoutingProfile('saved-route', t)).toBe('Zapisana trasa');
  });

  it('shows unknown profiles raw', () => {
    expect(formatRoutingProfile('fastbike#1', t)).toBe('fastbike#1');
    expect(formatRoutingProfile('constructor', t)).toBe('constructor');
  });

  it('translates to English', () => {
    setRuntimeLanguage('en');
    expect(formatRoutingProfile('road-shortest', t)).toBe('Road, shortest');
  });
});

describe('formatRoutingNotice', () => {
  it('translates known codes and keeps free text', () => {
    expect(formatRoutingNotice('STRAIGHT_LINE', t)).toBe(
      'Żaden silnik routingu nie odpowiedział — pokazano prostą linię między punktami.',
    );
    expect(formatRoutingNotice('Stara notka', t)).toBe('Stara notka');
    setRuntimeLanguage('en');
    expect(formatRoutingNotice('ENGINE_FALLBACK', t)).toBe('Local routing did not respond — a fallback engine was used.');
  });
});

describe('RouteStats notices', () => {
  it('renders notice codes as localized captions', () => {
    render(
      <RouteStats
        totalDistance={10000}
        totalGain={100}
        estimatedTimeSec={1800}
        estimatedTss={20}
        routePreview={{
          polyline: [],
          distanceM: 10000,
          elevationGainM: 100,
          estimatedTimeSec: 1800,
          estimatedTss: 20,
          provider: 'Valhalla',
          profile: 'road#1',
          pavedDistanceM: 8000,
          unpavedDistanceM: 2000,
          cyclewayDistanceM: 0,
          quietDistanceM: 0,
          notices: ['UNPAVED_SECTIONS', 'legacy text'],
        }}
        routeProviderLabel="Valhalla"
        generationInfo={null}
        showWeather={false}
        weatherStopCount={0}
        isRouting={false}
      />,
    );

    expect(screen.getByText('Trasa zawiera odcinki nieasfaltowe — sprawdź udział szutru przed zapisem.')).toBeDefined();
    expect(screen.getByText('legacy text')).toBeDefined();
    expect(screen.getByText(/Profil: Szosowo/)).toBeDefined();
  });
});

describe('RouteStats coverage', () => {
  const preview = {
    polyline: [],
    distanceM: 10000,
    elevationGainM: 100,
    estimatedTimeSec: 1800,
    estimatedTss: 20,
    provider: 'Valhalla',
    profile: 'road',
    notices: [],
  };
  const renderStats = (extra: { cycleRouteDistanceM?: number | null; familiarDistanceM?: number | null }) =>
    render(
      <RouteStats
        totalDistance={10000}
        totalGain={100}
        estimatedTimeSec={1800}
        estimatedTss={20}
        routePreview={{ ...preview, ...extra }}
        routeProviderLabel={null}
        generationInfo={null}
        showWeather={false}
        weatherStopCount={0}
        isRouting={false}
      />,
    );

  it('shows cycle-route and familiar-road shares', () => {
    renderStats({ cycleRouteDistanceM: 4400, familiarDistanceM: 8300 });
    expect(screen.getByText(/Szlaki 44% · Twoje drogi 83%/)).toBeDefined();
  });

  it('skips the shares when unknown', () => {
    renderStats({ cycleRouteDistanceM: null, familiarDistanceM: null });
    expect(screen.queryByText(/Szlaki|Twoje drogi/)).toBeNull();
  });
});
