import { formatRoutingNotice, formatRoutingProfile, type routePlannerControlsMessages } from '@/components/route-planner/messages';
import type { MapTileVariant } from '@/constants/mapTiles';
import type { PlannedRoute, RoutePreview } from '@/types/route';

type T = ReturnType<typeof routePlannerControlsMessages.useT>;

export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h === 0 ? `${m} min` : `${h}h ${m}min`;
}

function coverage(distance: number | null | undefined, total: number): string {
  return !distance || total <= 0 ? '—' : `${Math.round((distance / total) * 100)}%`;
}

export interface RouteSummaryInput {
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

/** Display-ready summary of the drawn route (`RoutePlannerView` key numbers band + notes). */
export interface RouteSummary {
  keyNumbers: Array<{ key: string; label: string; value: string | null; primary?: boolean }>;
  /** Engine, profile and surface/infrastructure shares in one line; null before the first preview. */
  details: string | null;
  /** Weather hint, routing notices and the "calculating" line. */
  notes: Array<{ key: string; text: string }>;
}

export function buildRouteSummary(input: RouteSummaryInput, t: T): RouteSummary {
  const { totalDistance, routePreview: preview } = input;
  const details = preview ? [
    input.routeProviderLabel ? t('stats.routingChip', { label: input.routeProviderLabel }) : null,
    preview.profile ? t('stats.profileChip', { label: formatRoutingProfile(preview.profile, t) }) : null,
    t('stats.pavedChip', { value: coverage(preview.pavedDistanceM, totalDistance) }),
    t('stats.unpavedChip', { value: coverage(preview.unpavedDistanceM, totalDistance) }),
    t('stats.cyclewayChip', { value: coverage(preview.cyclewayDistanceM, totalDistance) }),
    t('stats.quietChip', { value: coverage(preview.quietDistanceM, totalDistance) }),
    preview.cycleRouteDistanceM != null ? t('stats.cycleRouteChip', { value: coverage(preview.cycleRouteDistanceM, totalDistance) }) : null,
    preview.familiarDistanceM != null ? t('stats.familiarChip', { value: coverage(preview.familiarDistanceM, totalDistance) }) : null,
    input.generationInfo ? t('stats.inspirationChip', { name: input.generationInfo.sourceName }) : null,
  ].filter(Boolean).join(' · ') : null;
  return {
    keyNumbers: [
      { key: 'distance', label: t('stats.distance'), value: `${(totalDistance / 1000).toFixed(1)} km`, primary: true },
      { key: 'gain', label: t('stats.elevationGain'), value: `${Math.round(input.totalGain)} m` },
      { key: 'time', label: t('stats.estimatedTime'), value: formatDuration(input.estimatedTimeSec) },
      { key: 'tss', label: t('stats.estimatedTss'), value: input.estimatedTss > 0 ? String(input.estimatedTss) : null },
    ],
    details,
    notes: [
      ...(input.showWeather && input.weatherStopCount > 0 ? [{ key: 'weather', text: t('stats.weatherHint') }] : []),
      ...(preview?.notices ?? []).map((notice) => ({ key: notice, text: formatRoutingNotice(notice, t) })),
      ...(input.isRouting ? [{ key: 'routing', text: t('stats.calculating') }] : []),
    ],
  };
}

/** "Planner rowerowy · OpenStreetMap · Szosowo" under the preferences title. */
export function plannerCaption(mapVariant: MapTileVariant, preview: RoutePreview | null, t: T): string {
  return [
    t('controls.cyclingPlannerChip'),
    mapVariant === 'cycling' ? t('controls.cyclingLayerChip') : t('controls.osmLayerChip'),
    preview?.profile ? formatRoutingProfile(preview.profile, t) : null,
  ].filter(Boolean).join(' · ');
}

export interface SavedRouteRow { id: string; name: string; meta: string }

export function toSavedRouteRows(routes: PlannedRoute[]): SavedRouteRow[] {
  return routes.map((route) => ({
    id: route.id,
    name: route.name,
    meta: [
      `${(route.totalDistanceM / 1000).toFixed(1)} km`, `↑ ${Math.round(route.totalElevationGainM)} m`,
      formatDuration(route.estimatedTimeSec), `TSS ${route.estimatedTss}`,
    ].join(' · '),
  }));
}
