package pl.strava.analizator.domain.heatmap;

import java.util.List;
import java.util.UUID;

/**
 * Per-activity heatmap geometry, cached in {@code heatmap_tracks} — the single source of truth for the aggregate.
 * {@code matcherVersion} null = not evaluated by the map matcher yet (raw only, retry when it is available);
 * otherwise the {@code HeatmapTrackAssembler.VERSION} that produced it. Empty {@code parts} = nothing to draw
 * (virtual ride, no usable GPS) — stored so the activity is not pending forever.
 */
public record HeatmapTrack(UUID activityId, List<TrackPart> parts, Integer matcherVersion) {

    public HeatmapTrack {
        parts = List.copyOf(parts);
    }
}
