package pl.strava.analizator.heatmap.application.dto;

import java.util.List;

/**
 * @param uniqueKm     length of distinct road covered (each segment once)
 * @param version      changes whenever the aggregate changes — appended to tile URLs as {@code ?v=}
 * @param pendingCount activities still waiting for a (matched) track
 */
public record ActivityHeatmapDto(
        List<HeatmapSegmentDto> segments,
        int segmentCount,
        int routeCount,
        ActivityHeatmapBoundsDto bounds,
        double totalDistanceKm,
        int maxCount,
        String status,
        double uniqueKm,
        long version,
        long pendingCount) {
}
