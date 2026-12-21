package pl.strava.analizator.routes.adapters.routing;

import java.util.List;

import pl.strava.analizator.routes.domain.RoutePlanningPreferences;
import pl.strava.analizator.routes.domain.RoutePreview;

/** One routing backend in the {@link RoutingChainAdapter} chain. */
interface RouteEngine {

    /** Name used in {@code routing.engines}. */
    String name();

    /** All route candidates (at least one), without notices; throws a RuntimeException on any failure. */
    List<RoutePreview> candidates(List<double[]> waypoints, RoutePlanningPreferences prefs);
}
