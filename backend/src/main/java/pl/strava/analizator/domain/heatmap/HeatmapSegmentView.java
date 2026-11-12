package pl.strava.analizator.domain.heatmap;

/** One heatmap line with the number of activities that rode it. */
public record HeatmapSegmentView(double lat1, double lng1, double lat2, double lng2, int count) {
}
