import type { MapTileVariant } from '@/constants/mapTiles';
import { formatRoutingNotice, formatRoutingProfile, type routePlannerControlsMessages } from '@/features/routes/messages';
import type { PlannedRoute, RoutePreview } from '@/types/route';
import { formatDuration, formatNumber } from '@/utils/formatters';

type T = ReturnType<typeof routePlannerControlsMessages.useT>;
type ShareKey = 'stats.pavedChip' | 'stats.unpavedChip' | 'stats.cyclewayChip' | 'stats.quietChip' | 'stats.cycleRouteChip' | 'stats.familiarChip';

/** Share of the route; null when the router does not know it (saved and hand-drawn routes). */
function share(key: ShareKey, distance: number | null | undefined, total: number, t: T): string | null {
  return distance == null || total <= 0 ? null : t(key, { value: `${Math.round((distance / total) * 100)}%` });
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
    share('stats.pavedChip', preview.pavedDistanceM, totalDistance, t),
    share('stats.unpavedChip', preview.unpavedDistanceM, totalDistance, t),
    share('stats.cyclewayChip', preview.cyclewayDistanceM, totalDistance, t),
    share('stats.quietChip', preview.quietDistanceM, totalDistance, t),
    share('stats.cycleRouteChip', preview.cycleRouteDistanceM, totalDistance, t),
    share('stats.familiarChip', preview.familiarDistanceM, totalDistance, t),
    input.generationInfo ? t('stats.inspirationChip', { name: input.generationInfo.sourceName }) : null,
  ].filter(Boolean).join(' · ') : null;
  return {
    keyNumbers: [
      { key: 'distance', label: t('stats.distance'), value: `${formatNumber(totalDistance / 1000)} km`, primary: true },
      { key: 'gain', label: t('stats.elevationGain'), value: `${Math.round(input.totalGain)} m` },
      { key: 'time', label: t('stats.estimatedTime'), value: formatDuration(input.estimatedTimeSec, 'text') },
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
      `${formatNumber(route.totalDistanceM / 1000)} km`,
      // 0 means saved without elevation data, not a flat route
      ...(route.totalElevationGainM > 0 ? [`↑ ${Math.round(route.totalElevationGainM)} m`] : []),
      formatDuration(route.estimatedTimeSec, 'text'), `TSS ${route.estimatedTss}`,
    ].join(' · '),
  }));
}
