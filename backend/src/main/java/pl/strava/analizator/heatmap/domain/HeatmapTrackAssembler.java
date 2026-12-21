package pl.strava.analizator.heatmap.domain;

import pl.strava.analizator.domain.geo.Geo;
import pl.strava.analizator.domain.geo.GeoPoint;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import pl.strava.analizator.heatmap.domain.MatchedTrace.Edge;
import pl.strava.analizator.heatmap.domain.MatchedTrace.Point;
import pl.strava.analizator.heatmap.domain.MatchedTrace.PointType;

/**
 * Turns one cleaned GPS piece ({@link TrackCleaner}) and its map match into heatmap parts: road edges that follow the
 * raw trace become matched parts, everything else stays raw GPS. Parts are not in trace order (the aggregator does
 * not need it).
 */
public final class HeatmapTrackAssembler {

    /** Bump when the assembly rules change — every track is rematched. */
    public static final int VERSION = 2;
    /** An edge is accepted only if every vertex lies this close to the raw trace (probe: vertex p99 13 m). */
    public static final double MAX_EDGE_DISTANCE_M = 25;
    /**
     * Raw segments longer than this are GPS holes the matcher may fill with a routed guess; never trusted as evidence.
     * Same as the cleaner's split threshold, not 50 m: live, a 50 m cap rejected half of a sparse (≈19 m/point)
     * recording and 1–3 % of dense ones, while a guess straying > 25 m from a ≤ 200 m chord is still rejected.
     */
    static final double MAX_EVIDENCE_SEGMENT_M = TrackCleaner.MAX_STEP_M;

    private static final double M_PER_DEG = 111_195.0;
    /** Grid cell ≥ MAX_EDGE_DISTANCE_M + MAX_EVIDENCE_SEGMENT_M, so a 3×3 lookup finds every candidate segment. */
    private static final double CELL_M = MAX_EDGE_DISTANCE_M + MAX_EVIDENCE_SEGMENT_M;

    private HeatmapTrackAssembler() {
    }

    /** Road network for a Strava sport type; empty = do not match (keep raw GPS). */
    public static Optional<MatchProfile> profileFor(String stravaSportType) {
        if (stravaSportType == null) {
            return Optional.empty();
        }
        return switch (stravaSportType) {
            case "Ride", "MountainBikeRide", "GravelRide", "EBikeRide", "EMountainBikeRide", "Velomobile", "Handcycle" ->
                    Optional.of(MatchProfile.BICYCLE);
            case "Run", "TrailRun", "Walk", "Hike" -> Optional.of(MatchProfile.PEDESTRIAN);
            default -> Optional.empty();
        };
    }

    /** The whole piece as one unmatched part (none if it cannot form a segment). */
    public static List<TrackPart> raw(List<GeoPoint> piece) {
        return piece.size() < 2 ? List.of() : List.of(new TrackPart(piece, false));
    }

    public static List<TrackPart> assemble(List<GeoPoint> piece, MatchedTrace match) {
        if (match.points().size() != piece.size()) {
            throw new IllegalArgumentException(
                    "match has " + match.points().size() + " points for a piece of " + piece.size());
        }
        List<GeoPoint> shape = match.shape();
        List<Edge> edges = match.edges();
        Evidence evidence = new Evidence(piece);
        boolean[] accepted = new boolean[edges.size()];
        for (int e = 0; e < edges.size(); e++) {
            accepted[e] = isAccepted(edges.get(e), shape, evidence);
        }

        List<TrackPart> parts = new ArrayList<>();
        List<GeoPoint> current = new ArrayList<>();
        for (int e = 0; e < edges.size(); e++) {
            Edge edge = edges.get(e);
            if (!accepted[e]) {
                // shortcut: this part now ends on a real OSM vertex but the aggregator keys its last segment as a
                // partial edge (vertex + bearing), so that edge's count may split from rides that traverse it fully;
                // tag "ends at a vertex" on TrackPart if the split shows on the live heatmap
                close(current, parts);
                current = new ArrayList<>();
                continue;
            }
            boolean continues = e > 0 && accepted[e - 1] && edges.get(e - 1).endShapeIndex() == edge.beginShapeIndex();
            if (!continues) {
                close(current, parts);
                current = new ArrayList<>(List.of(shape.get(edge.beginShapeIndex())));
            }
            current.addAll(shape.subList(edge.beginShapeIndex() + 1, edge.endShapeIndex() + 1));
        }
        close(current, parts);

        int n = piece.size();
        for (int start = 0; start < n; start++) {
            if (isCovered(match.points().get(start), accepted)) {
                continue;
            }
            int end = start;
            while (end + 1 < n && !isCovered(match.points().get(end + 1), accepted)) {
                end++;
            }
            // one covered neighbour on each side connects the raw line to the adjacent matched parts
            List<GeoPoint> run = piece.subList(Math.max(0, start - 1), Math.min(n, end + 2));
            if (run.size() >= 2) {
                parts.add(new TrackPart(run, false));
            }
            start = end;
        }
        return parts;
    }

    private static boolean isAccepted(Edge edge, List<GeoPoint> shape, Evidence evidence) {
        if (edge.endShapeIndex() <= edge.beginShapeIndex()) {
            return false; // a single vertex cannot be drawn; its points stay raw
        }
        for (int i = edge.beginShapeIndex(); i <= edge.endShapeIndex(); i++) {
            if (!evidence.isNear(shape.get(i))) {
                return false;
            }
        }
        return true;
    }

    private static boolean isCovered(Point point, boolean[] accepted) {
        return point.type() != PointType.UNMATCHED
                && point.edgeIndex() >= 0 && point.edgeIndex() < accepted.length && accepted[point.edgeIndex()];
    }

    private static void close(List<GeoPoint> current, List<TrackPart> parts) {
        if (current.size() >= 2) {
            parts.add(new TrackPart(current, true));
        }
    }

    /** Raw segments short enough to be real GPS evidence, bucketed on a grid by their start point. */
    private static final class Evidence {

        private final List<GeoPoint> piece;
        private final double cellLatDeg = CELL_M / M_PER_DEG;
        private final double cellLngDeg;
        private final Map<Long, List<Integer>> grid = new HashMap<>();

        Evidence(List<GeoPoint> piece) {
            this.piece = piece;
            double maxAbsLat = piece.stream().mapToDouble(p -> Math.abs(p.lat())).max().orElse(0);
            // sized at the piece's most poleward latitude, so a cell is ≥ CELL_M wide everywhere in the piece
            this.cellLngDeg = cellLatDeg / Math.max(0.01, Math.cos(Math.toRadians(maxAbsLat)));
            for (int i = 0; i + 1 < piece.size(); i++) {
                if (Geo.distanceMeters(piece.get(i), piece.get(i + 1)) <= MAX_EVIDENCE_SEGMENT_M) {
                    grid.computeIfAbsent(cell(row(piece.get(i)), column(piece.get(i))), k -> new ArrayList<>()).add(i);
                }
            }
        }

        boolean isNear(GeoPoint vertex) {
            long row = row(vertex);
            long column = column(vertex);
            for (long dr = -1; dr <= 1; dr++) {
                for (long dc = -1; dc <= 1; dc++) {
                    for (int i : grid.getOrDefault(cell(row + dr, column + dc), List.of())) {
                        if (distanceToSegment(vertex, piece.get(i), piece.get(i + 1)) <= MAX_EDGE_DISTANCE_M) {
                            return true;
                        }
                    }
                }
            }
            return false;
        }

        private long row(GeoPoint p) {
            return (long) Math.floor(p.lat() / cellLatDeg);
        }

        private long column(GeoPoint p) {
            return (long) Math.floor(p.lng() / cellLngDeg);
        }

        private static long cell(long row, long column) {
            return row * 1_000_003L + column;
        }

        /** Flat projection around {@code p}; exact enough for segments ≤ 200 m. */
        private static double distanceToSegment(GeoPoint p, GeoPoint a, GeoPoint b) {
            double scale = Math.cos(Math.toRadians(p.lat())) * M_PER_DEG;
            double ax = (a.lng() - p.lng()) * scale;
            double ay = (a.lat() - p.lat()) * M_PER_DEG;
            double bx = (b.lng() - p.lng()) * scale;
            double by = (b.lat() - p.lat()) * M_PER_DEG;
            double dx = bx - ax;
            double dy = by - ay;
            double lengthSquared = dx * dx + dy * dy;
            double t = lengthSquared == 0 ? 0 : Math.clamp(-(ax * dx + ay * dy) / lengthSquared, 0, 1);
            return Math.hypot(ax + t * dx, ay + t * dy);
        }
    }
}
