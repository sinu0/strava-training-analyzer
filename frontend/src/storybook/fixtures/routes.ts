import type { PlannedRoute } from '@/types/route';
import { DEFAULT_UI_PREFERENCES } from '@/utils/uiPreferences';

/** Demo data for /routes (hooks/useRoutePlanner): two saved loops south of Kraków. */
function loop(id: string, name: string, points: Array<[number, number]>, km: number, climb: number, tss: number): PlannedRoute {
  return {
    id, name,
    waypoints: points.map(([lat, lng], index) => ({ index, lat, lng, elevationM: 220 + index * 40 })),
    polyline: points,
    totalDistanceM: km * 1000, totalElevationGainM: climb, totalElevationLossM: climb,
    estimatedTimeSec: Math.round((km / 27) * 3600), estimatedTss: tss,
    createdAt: '2026-09-14T08:00:00Z', updatedAt: '2026-10-02T08:00:00Z',
  };
}

export const plannedRoutes: PlannedRoute[] = [
  loop('route-1', 'Pętla przez Tyniec', [[50.0614, 19.9366], [50.0205, 19.8231], [49.9932, 19.8724], [50.0614, 19.9366]], 48.2, 410, 62),
  loop('route-2', 'Dolinki Krakowskie', [[50.0614, 19.9366], [50.1532, 19.7861], [50.1876, 19.8424], [50.0614, 19.9366]], 86.5, 980, 128),
];

/** Seeds: `['routes']` (`useRoutes`) and `['v2','ui-preferences']` (`useUiPreferences`, for the shortcut pin button). */
export const routeQueries = (routes: PlannedRoute[] = plannedRoutes): Array<[readonly unknown[], unknown]> => [
  [['routes'], routes],
  [['v2', 'ui-preferences'], DEFAULT_UI_PREFERENCES],
];
