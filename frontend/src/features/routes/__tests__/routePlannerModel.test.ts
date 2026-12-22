import { describe, expect, it } from 'vitest';

import { routePlannerControlsMessages } from '@/features/routes/messages';
import { buildRouteSummary, plannerCaption, toSavedRouteRows, type RouteSummaryInput } from '@/features/routes/routePlannerModel';
import { routePreview, savedRoutes } from '@/storybook/fixtures/route';
import { formatDuration } from '@/utils/formatters';

const { t } = routePlannerControlsMessages;
const input = (extra: Partial<RouteSummaryInput> = {}): RouteSummaryInput => ({
  totalDistance: 10_000, totalGain: 100.4, estimatedTimeSec: 1800, estimatedTss: 20, routePreview: null, routeProviderLabel: null,
  generationInfo: null, showWeather: false, weatherStopCount: 0, isRouting: false, ...extra,
});
const preview = { ...routePreview, profile: 'road#1', pavedDistanceM: 8000, unpavedDistanceM: 2000, cyclewayDistanceM: 0, quietDistanceM: 0 };

describe('buildRouteSummary', () => {
  it('formats the key numbers and hides a zero TSS', () => {
    expect(buildRouteSummary(input(), t).keyNumbers.map((k) => k.value)).toEqual(['10.0 km', '100 m', '30 min', '20']);
    expect(buildRouteSummary(input({ estimatedTss: 0, estimatedTimeSec: 5400 }), t).keyNumbers.map((k) => k.value)).toEqual(['10.0 km', '100 m', '1 h 30 min', null]);
    expect(buildRouteSummary(input(), t).details).toBeNull();
  });

  it('lists engine, profile and shares, with cycle-route and familiar shares only when known', () => {
    const details = buildRouteSummary(input({ routePreview: { ...preview, cycleRouteDistanceM: 4400, familiarDistanceM: 8300 }, routeProviderLabel: 'Valhalla' }), t).details;
    expect(details).toContain('Routing: Valhalla');
    expect(details).toContain('Profil: Szosowo');
    expect(details).toContain('Asfalt 80% · Szuter 20% · Infrastruktura rowerowa 0% · Spokojne odcinki 0%');
    expect(details).toContain('Szlaki 44% · Twoje drogi 83%');
    const bare = buildRouteSummary(input({ routePreview: { ...preview, cycleRouteDistanceM: null, familiarDistanceM: null } }), t).details;
    expect(bare).not.toMatch(/Szlaki|Twoje drogi/);
    const saved = buildRouteSummary(input({ routePreview: { ...preview, profile: '', pavedDistanceM: null, unpavedDistanceM: null, cyclewayDistanceM: null, quietDistanceM: null, cycleRouteDistanceM: null, familiarDistanceM: null }, routeProviderLabel: 'Zapisana trasa' }), t).details;
    expect(saved).toBe('Routing: Zapisana trasa');
  });

  it('translates notices and adds the weather and calculating lines', () => {
    const { notes } = buildRouteSummary(input({ routePreview: { ...preview, notices: ['UNPAVED_SECTIONS', 'legacy text'] }, showWeather: true, weatherStopCount: 2, isRouting: true }), t);
    expect(notes.map((n) => n.text)).toEqual([
      t('stats.weatherHint'),
      'Trasa zawiera odcinki nieasfaltowe — sprawdź udział szutru przed zapisem.',
      'legacy text',
      t('stats.calculating'),
    ]);
  });
});

describe('plannerCaption / toSavedRouteRows / formatDuration', () => {
  it('builds the preferences caption', () => {
    expect(plannerCaption('cycling', { ...preview, profile: 'road' }, t)).toBe('Planner rowerowy · Warstwa rowerowa (beta) · Szosowo');
    expect(plannerCaption('standard', null, t)).toBe('Planner rowerowy · OpenStreetMap');
  });

  it('summarises saved routes in one line', () => {
    expect(toSavedRouteRows(savedRoutes)[0]).toEqual({ id: 'route-1', name: 'Tyniec loop', meta: '12.4 km · ↑ 118 m · 29 min · TSS 24' });
    expect(toSavedRouteRows([{ ...savedRoutes[0]!, totalElevationGainM: 0 }])[0]!.meta).toBe('12.4 km · 29 min · TSS 24');
  });

  it('formats minutes and hours', () => {
    expect(formatDuration(59 * 60, 'text')).toBe('59 min');
    expect(formatDuration(3600 + 5 * 60, 'text')).toBe('1 h 05 min');
  });
});
