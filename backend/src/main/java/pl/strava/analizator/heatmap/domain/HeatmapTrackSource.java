package pl.strava.analizator.heatmap.domain;

import pl.strava.analizator.domain.geo.GeoPoint;
import java.util.List;
import java.util.UUID;

/** Input for building a {@link HeatmapTrack}: the raw GPS stream plus what decides virtual/profile. */
public record HeatmapTrackSource(UUID activityId, String stravaSportType, String deviceName, Boolean trainer, List<GeoPoint> trace) {

    public HeatmapTrackSource {
        trace = List.copyOf(trace);
    }
}
