package pl.strava.analizator.heatmap.domain.port;

import java.util.List;
import java.util.UUID;

import pl.strava.analizator.heatmap.domain.HeatmapTrack;
import pl.strava.analizator.heatmap.domain.HeatmapTrackSource;

/** Per-activity heatmap geometry cache ({@code heatmap_tracks}). */
public interface HeatmapTrackRepository {

    /**
     * Activities with a non-empty GPS stream that need a track: no row yet, or — when {@code matcherEnabled} —
     * a row whose matcher version is null or below {@code matcherVersion}. Oldest activity first.
     * Reads only the lat/lng streams, never the whole activity.
     */
    List<HeatmapTrackSource> findPending(int matcherVersion, boolean matcherEnabled, int limit);

    long countPending(int matcherVersion, boolean matcherEnabled);

    /** Insert or replace the row for {@code track.activityId()}. */
    void save(HeatmapTrack track);

    void invalidate(UUID activityId);

    void deleteAll();

    List<HeatmapTrack> findAll();
}
