package pl.strava.analizator.domain.port;

import java.util.List;

/** How much of a planned route lies on roads the athlete has already ridden (personal heatmap). */
public interface RideFamiliarity {

    /** @return metres of the {@code [lat, lng]} polyline on ridden roads; 0 while the heatmap is not loaded */
    double familiarMeters(List<double[]> polyline);
}
