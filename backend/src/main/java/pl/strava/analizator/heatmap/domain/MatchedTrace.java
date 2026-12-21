package pl.strava.analizator.heatmap.domain;

import pl.strava.analizator.domain.geo.GeoPoint;
import java.util.List;

/**
 * Map-matcher output, engine-neutral (mirrors Valhalla {@code trace_attributes}).
 *
 * @param shape  matched geometry, one array across all route breaks; indices below refer to it.
 *               Trimmed: the first/last vertex of each leg is a projection mid-edge, not an OSM vertex.
 * @param edges  road edges in order, each spanning {@code shape[beginShapeIndex..endShapeIndex]}.
 *               A leg (continuous route) break is {@code next.beginShapeIndex != prev.endShapeIndex} —
 *               the only reliable signal; Valhalla also breaks routes without discontinuity flags.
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
     * @param beginRouteDiscontinuity   the matched route breaks after this point (last point before a gap)
     * @param endRouteDiscontinuity     the matched route resumes at this point (first point after a gap)
     *                                  — informational only; detect legs from edge indices
     */
    public record Point(PointType type, int edgeIndex, boolean beginRouteDiscontinuity, boolean endRouteDiscontinuity) {
    }

    public enum PointType {
        MATCHED,
        INTERPOLATED,
        UNMATCHED
    }
}
