package pl.strava.analizator.domain.heatmap;

import pl.strava.analizator.domain.geo.GeoPoint;
import java.util.List;

/**
 * One continuous piece of a ride on the heatmap.
 * {@code matched} = points are OSM road vertices (except the first/last, which may lie mid-edge);
 * otherwise they are cleaned raw GPS.
 */
public record TrackPart(List<GeoPoint> points, boolean matched) {

    public TrackPart {
        points = List.copyOf(points);
    }
}
