package pl.strava.analizator.routes.domain.port;

import java.util.List;

import pl.strava.analizator.routes.domain.RoutePlanningPreferences;
import pl.strava.analizator.routes.domain.RoutePreview;

public interface RouteRoutingPort {
    RoutePreview calculateRoute(List<double[]> waypoints, RoutePlanningPreferences preferences);
}
