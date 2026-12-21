package pl.strava.analizator.routes.application.dto;

import java.util.List;

import pl.strava.analizator.routes.domain.RoutePlanningPreferences;

public record RoutePreviewRequestDto(
        List<double[]> waypoints,
        RoutePlanningPreferences preferences
) {
}
