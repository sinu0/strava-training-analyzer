package pl.strava.analizator.domain.heatmap;

import java.util.List;

/**
 * Map-matcher output, engine-neutral (mirrors Valhalla {@code trace_attributes}).
 *
 * @param shape  matched geometry; indices below refer to it
 * @param edges  consecutive road edges, each spanning {@code shape[beginShapeIndex..endShapeIndex]}
 * @param points one entry per input trace point, same order
 */
public record MatchedTrace(List<GeoPoint> shape, List<Edge> edges, List<Point> points) {

    public MatchedTrace {
        shape = List.copyOf(shape);
        edges = List.copyOf(edges);
        points = List.copyOf(points);
    }

    public record Edge(int beginShapeIndex, int endShapeIndex) {
    }

    /**
     * @param edgeIndex                 index into {@code edges}, or -1 when unmatched
     * @param beginRouteDiscontinuity   the matched route restarts at this point
     * @param endRouteDiscontinuity     the matched route breaks after this point
     */
    public record Point(PointType type, int edgeIndex, boolean beginRouteDiscontinuity, boolean endRouteDiscontinuity) {
    }

    public enum PointType {
        MATCHED,
        INTERPOLATED,
        UNMATCHED
    }
}
