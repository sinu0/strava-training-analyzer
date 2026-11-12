package pl.strava.analizator.domain.heatmap;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * In-memory heatmap: segment → number of activities that rode it. Incremental ({@link #add} / {@link #remove}).
 * Mutable and not thread-safe — the service mutates its own instance and publishes {@link #mergedParallel()}.
 *
 * <p>Segment keys: an undirected pair of vertices rounded to {@link #COORD_SCALE}; each activity counts a segment once.
 * The first and last segment of a matched part are partial edges (they start/end mid-edge), so they are keyed by the
 * OSM vertex they touch plus a {@link #BEARING_BUCKET_DEG} direction bucket — many rides starting from the same place
 * become one line, drawn with the longest partial seen. Raw parts use plain consecutive-pair keys.
 */
public final class HeatmapAggregator {

    /** Vertex rounding: 1e-6° ≈ 0.1 m; matched vertices are identical across rides anyway. */
    public static final double COORD_SCALE = 1e6;
    /** Direction bucket for partial end edges. */
    public static final double BEARING_BUCKET_DEG = 15;
    /** Spatial index cell size (≈ 1.1 km north–south). */
    static final double CELL_DEG = 0.01;
    /** Parallel lines closer than this are merged (sidewalk, cycleway, both carriageways of a dual road). */
    public static final double MERGE_DISTANCE_M = 35;
    /** Max direction difference of merged lines. */
    public static final double MERGE_ANGLE_DEG = 20;
    static final double MERGE_SAMPLE_M = 10;
    static final double MERGE_END_SLACK_M = 2;
    /** Two segments joined along the line within this distance, with gentle turns only, are one line (hairpin). */
    // shortcut: a dual carriageway joined by a U-turn ramp looks like a hairpin, so it stays two lines within ~150 m
    // of the ramp; distinguish by OSM way ids (Valhalla edge.way_id) if that shows on the map
    static final double SAME_LINE_M = 300;
    static final double SAME_LINE_TURN_DEG = 80;
    /** Loose ends closer than this are bridged (route breaks of the matcher, a few GPS steps). */
    static final double BRIDGE_M = 25;
    /** Pieces shorter than this after vertices are pulled onto the absorbing line are not drawn (collapsed hops). */
    static final double MIN_DRAWN_M = 1;
    /** Shorter segments have no reliable direction — merged on proximity alone. */
    static final double MERGE_MIN_ANGLE_LENGTH_M = 5;
    /** Merge index cell (≈ 43 m east–west at 50°N) — one ring of neighbours covers {@link #MERGE_DISTANCE_M}. */
    static final double MERGE_CELL_DEG = 0.0006;
    private static final double METERS_PER_DEGREE = 111_195;

    private final Map<Key, Segment> segments;
    private final Map<UUID, Set<Key>> keysByActivity;
    private final Map<Long, Set<Key>> index;
    private double totalMeters;
    private int maxCount;
    private Bounds bounds;
    /** max/bounds may be stale (too large) after a remove; recomputed on the next query. */
    private boolean stale;

    public HeatmapAggregator() {
        this(new HashMap<>(), new HashMap<>(), new HashMap<>());
    }

    private HeatmapAggregator(Map<Key, Segment> segments, Map<UUID, Set<Key>> keysByActivity, Map<Long, Set<Key>> index) {
        this.segments = segments;
        this.keysByActivity = keysByActivity;
        this.index = index;
    }

    /** Adds the activity; an activity already present is replaced. */
    public void add(HeatmapTrack track) {
        remove(track.activityId());
        Map<Key, double[]> own = new LinkedHashMap<>();
        for (TrackPart part : track.parts()) {
            collect(part, own);
        }
        if (own.isEmpty()) {
            return;
        }
        for (Map.Entry<Key, double[]> entry : own.entrySet()) {
            increment(entry.getKey(), entry.getValue());
        }
        keysByActivity.put(track.activityId(), Set.copyOf(own.keySet()));
    }

    public void remove(UUID activityId) {
        Set<Key> keys = keysByActivity.remove(activityId);
        if (keys == null) {
            return;
        }
        for (Key key : keys) {
            Segment segment = segments.get(key);
            if (--segment.count == 0) {
                segments.remove(key);
                totalMeters -= segment.lengthMeters;
                unindex(key, segment);
            }
        }
        stale = true;
    }

    public int maxCount() {
        refresh();
        return maxCount;
    }

    /** Bounding box of all segments, or null when empty. */
    public Bounds bounds() {
        refresh();
        return bounds;
    }

    public double uniqueKm() {
        return segments.isEmpty() ? 0 : totalMeters / 1000;
    }

    public int segmentCount() {
        return segments.size();
    }

    /** Activities contributing at least one segment. */
    public int routeCount() {
        return keysByActivity.size();
    }

    /** Segments whose bounding box intersects the query box — a long segment crossing a tile is included. */
    public List<HeatmapSegmentView> segmentsIn(double minLat, double minLng, double maxLat, double maxLng) {
        int minRow = cell(minLat);
        int maxRow = cell(maxLat);
        int minCol = cell(minLng);
        int maxCol = cell(maxLng);
        Set<Key> candidates = new LinkedHashSet<>();
        long queryCells = (long) (maxRow - minRow + 1) * (maxCol - minCol + 1);
        if (queryCells > index.size()) {
            // wide query (low zoom): cheaper to walk the occupied cells
            index.forEach((cellId, keys) -> {
                int row = (int) (cellId / CELL_ROW_STRIDE) - ROW_OFFSET;
                int col = (int) (cellId % CELL_ROW_STRIDE) - COL_OFFSET;
                if (row >= minRow && row <= maxRow && col >= minCol && col <= maxCol) {
                    candidates.addAll(keys);
                }
            });
        } else {
            for (int row = minRow; row <= maxRow; row++) {
                for (int col = minCol; col <= maxCol; col++) {
                    Set<Key> keys = index.get(cellId(row, col));
                    if (keys != null) {
                        candidates.addAll(keys);
                    }
                }
            }
        }
        List<HeatmapSegmentView> result = new ArrayList<>();
        for (Key key : candidates) {
            Segment s = segments.get(key);
            if (Math.max(s.lat1, s.lat2) >= minLat && Math.min(s.lat1, s.lat2) <= maxLat
                    && Math.max(s.lng1, s.lng2) >= minLng && Math.min(s.lng1, s.lng2) <= maxLng) {
                result.add(new HeatmapSegmentView(s.lat1, s.lng1, s.lat2, s.lng2, s.count));
            }
        }
        return result;
    }

    /**
     * Read-only snapshot for publishing, with parallel lines merged. Segments are visited from the most ridden; one
     * whose every ~{@link #MERGE_SAMPLE_M} m sample lies ≤ {@link #MERGE_DISTANCE_M} from already kept segments running
     * within {@link #MERGE_ANGLE_DEG} of its direction (sidewalk, cycleway, other carriageway, raw GPS next to the road)
     * is dropped and its riders are added to those segments — a ride on both lines counts once. Not when the two are
     * one line bending back (a hairpin): reachable from each other along the line with gentle turns only.
     * The dropped segment's vertices are pulled onto the line that absorbed it, so whatever touched them (the end of a
     * cycleway joining the road, a hop from the sidewalk, the other line where the kept line switches sides) stays
     * connected. Finally loose ends close together are bridged. Do not mutate the result.
     */
    public HeatmapAggregator mergedParallel() {
        Map<Key, Set<UUID>> riders = new HashMap<>(segments.size() * 4 / 3 + 1);
        keysByActivity.forEach((id, keys) -> keys.forEach(k -> riders.computeIfAbsent(k, x -> new HashSet<>()).add(id)));
        Map<Long, List<Key>> byVertex = new HashMap<>();
        segments.forEach((key, s) -> {
            byVertex.computeIfAbsent(vertexId(s.lat1, s.lng1), v -> new ArrayList<>()).add(key);
            byVertex.computeIfAbsent(vertexId(s.lat2, s.lng2), v -> new ArrayList<>()).add(key);
        });
        List<Key> order = new ArrayList<>(segments.keySet());
        order.sort(Comparator.comparingInt((Key k) -> -segments.get(k).count)
                .thenComparingDouble(k -> -segments.get(k).lengthMeters)
                .thenComparingLong(Key::a).thenComparingLong(Key::b));

        Map<Key, Segment> kept = new HashMap<>();
        Map<Long, List<Key>> fine = new HashMap<>(); // kept segments by MERGE_CELL_DEG cell
        Map<Long, double[]> snap = new HashMap<>();  // vertex of a dropped segment → point on the absorbing line
        for (Key key : order) {
            Segment s = segments.get(key);
            Set<Key> along = keptAlong(s, kept, fine);
            if (along == null || sameLine(key, along, byVertex)) {
                Segment copy = s.copy();
                copy.riders = new HashSet<>(riders.get(key));
                kept.put(key, copy);
                forEachFineCell(copy, cell -> fine.computeIfAbsent(cell, c -> new ArrayList<>()).add(key));
                continue;
            }
            for (Key target : along) {
                Segment line = kept.get(target);
                line.riders.addAll(riders.get(key));
                line.count = line.riders.size();
            }
            snap.putIfAbsent(vertexId(s.lat1, s.lng1), nearestPoint(s.lat1, s.lng1, along, kept));
            snap.putIfAbsent(vertexId(s.lat2, s.lng2), nearestPoint(s.lat2, s.lng2, along, kept));
        }

        HeatmapAggregator out = new HeatmapAggregator(new HashMap<>(), new HashMap<>(keysByActivity), new HashMap<>());
        kept.forEach((key, k) -> {
            double[] a = snap.getOrDefault(vertexId(k.lat1, k.lng1), new double[] {k.lat1, k.lng1});
            double[] b = snap.getOrDefault(vertexId(k.lat2, k.lng2), new double[] {k.lat2, k.lng2});
            Segment moved = new Segment(round(a[0]), round(a[1]), round(b[0]), round(b[1]), k.count);
            if (moved.lengthMeters >= MIN_DRAWN_M) {
                out.segments.put(key, moved);
            }
        });
        out.bridgeLooseEnds();
        out.segments.forEach((key, k) -> {
            out.totalMeters += k.lengthMeters;
            out.maxCount = Math.max(out.maxCount, k.count);
            forEachCell(k, cell -> out.index.computeIfAbsent(cell, c -> new HashSet<>()).add(key));
            out.extendBounds(k);
        });
        return out;
    }

    /** True when {@code from} reaches one of {@code targets} along the line: ≤ {@link #SAME_LINE_M}, turns ≤ {@link #SAME_LINE_TURN_DEG}. */
    private boolean sameLine(Key from, Set<Key> targets, Map<Long, List<Key>> byVertex) {
        record Step(Key key, long exit, double travelled) {
        }
        Segment start = segments.get(from);
        java.util.ArrayDeque<Step> queue = new java.util.ArrayDeque<>();
        queue.add(new Step(from, vertexId(start.lat1, start.lng1), 0));
        queue.add(new Step(from, vertexId(start.lat2, start.lng2), 0));
        Set<Key> seen = new HashSet<>(Set.of(from));
        while (!queue.isEmpty()) {
            Step step = queue.poll();
            Segment here = segments.get(step.key());
            boolean exitAtEnd = vertexId(here.lat2, here.lng2) == step.exit();
            double[] in = exitAtEnd
                    ? new double[] {here.lat1, here.lng1, here.lat2, here.lng2}
                    : new double[] {here.lat2, here.lng2, here.lat1, here.lng1};
            for (Key next : byVertex.getOrDefault(step.exit(), List.of())) {
                Segment n = segments.get(next);
                if (seen.contains(next)) {
                    continue;
                }
                boolean leaveFromStart = vertexId(n.lat1, n.lng1) == step.exit();
                double[] out = leaveFromStart
                        ? new double[] {n.lat1, n.lng1, n.lat2, n.lng2}
                        : new double[] {n.lat2, n.lng2, n.lat1, n.lng1};
                if (turnDegrees(in, out) > SAME_LINE_TURN_DEG || step.travelled() + n.lengthMeters > SAME_LINE_M) {
                    continue;
                }
                if (targets.contains(next)) {
                    return true;
                }
                seen.add(next);
                queue.add(new Step(next, vertexId(out[2], out[3]), step.travelled() + n.lengthMeters));
            }
        }
        return false;
    }

    /** Direction change between two consecutive pieces {from→to}, in degrees. */
    private static double turnDegrees(double[] in, double[] out) {
        double k = Math.cos(Math.toRadians(in[2]));
        double ax = (in[3] - in[1]) * k;
        double ay = in[2] - in[0];
        double bx = (out[3] - out[1]) * k;
        double by = out[2] - out[0];
        double norm = Math.hypot(ax, ay) * Math.hypot(bx, by);
        return norm == 0 ? 0 : Math.toDegrees(Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by) / norm))));
    }

    private static double[] nearestPoint(double lat, double lng, Set<Key> lines, Map<Key, Segment> kept) {
        double[] best = {lat, lng};
        double bestDistance = Double.POSITIVE_INFINITY;
        for (Key key : lines) {
            Segment s = kept.get(key);
            double kx = Math.cos(Math.toRadians(lat));
            double dx = (s.lng2 - s.lng1) * kx;
            double dy = s.lat2 - s.lat1;
            double len2 = dx * dx + dy * dy;
            double t = len2 == 0 ? 0
                    : Math.max(0, Math.min(1, ((lng - s.lng1) * kx * dx + (lat - s.lat1) * dy) / len2));
            double pLat = s.lat1 + t * (s.lat2 - s.lat1);
            double pLng = s.lng1 + t * (s.lng2 - s.lng1);
            double d = Geo.distanceMeters(lat, lng, pLat, pLng);
            if (d < bestDistance) {
                bestDistance = d;
                best = new double[] {pLat, pLng};
            }
        }
        return best;
    }

    /**
     * Joins loose ends ≤ {@link #BRIDGE_M} apart (strongest lines first) — e.g. across a route break of the matcher —
     * so the drawing stays continuous.
     */
    private void bridgeLooseEnds() {
        Map<Long, Integer> degree = new HashMap<>();
        Map<Long, double[]> ends = new HashMap<>(); // vertex → {lat, lng, count}
        Map<Long, Long> parent = new HashMap<>(); // union-find over vertices: bridge only separate pieces
        segments.forEach((key, s) -> {
            long a = vertexId(s.lat1, s.lng1);
            long b = vertexId(s.lat2, s.lng2);
            for (double[] v : new double[][] {{s.lat1, s.lng1}, {s.lat2, s.lng2}}) {
                long id = vertexId(v[0], v[1]);
                degree.merge(id, 1, Integer::sum);
                ends.put(id, new double[] {v[0], v[1], s.count});
            }
            union(parent, a, b);
        });
        List<Long> loose = new ArrayList<>(degree.entrySet().stream().filter(e -> e.getValue() == 1)
                .map(Map.Entry::getKey).toList());
        Map<Long, List<Long>> grid = new HashMap<>();
        for (long id : loose) {
            double[] v = ends.get(id);
            grid.computeIfAbsent(fineCellId(cell(v[0], MERGE_CELL_DEG), cell(v[1], MERGE_CELL_DEG)),
                    c -> new ArrayList<>()).add(id);
        }
        loose.sort(Comparator.comparingDouble((Long id) -> -ends.get(id)[2]).thenComparingLong(id -> id));
        Set<Long> used = new HashSet<>();
        for (long id : loose) {
            if (used.contains(id)) {
                continue;
            }
            double[] v = ends.get(id);
            Long best = null;
            double bestDistance = BRIDGE_M;
            int row = cell(v[0], MERGE_CELL_DEG);
            int col = cell(v[1], MERGE_CELL_DEG);
            for (int r = row - 1; r <= row + 1; r++) {
                for (int c = col - 1; c <= col + 1; c++) {
                    for (long other : grid.getOrDefault(fineCellId(r, c), List.of())) {
                        if (other == id || used.contains(other) || find(parent, other) == find(parent, id)) {
                            continue;
                        }
                        double[] w = ends.get(other);
                        double d = Geo.distanceMeters(v[0], v[1], w[0], w[1]);
                        if (d <= bestDistance) {
                            bestDistance = d;
                            best = other;
                        }
                    }
                }
            }
            if (best != null) {
                used.add(id);
                used.add(best);
                union(parent, id, best);
                double[] w = ends.get(best);
                segments.putIfAbsent(new Key(Math.min(id, best), Math.max(id, best)),
                        new Segment(v[0], v[1], w[0], w[1], (int) Math.min(v[2], w[2])));
            }
        }
    }

    private static long find(Map<Long, Long> parent, long v) {
        long root = v;
        while (parent.getOrDefault(root, root) != root) {
            root = parent.get(root);
        }
        while (v != root) { // path compression
            long next = parent.getOrDefault(v, v);
            parent.put(v, root);
            v = next;
        }
        return root;
    }

    private static void union(Map<Long, Long> parent, long a, long b) {
        long ra = find(parent, a);
        long rb = find(parent, b);
        if (ra != rb) {
            parent.put(ra, rb);
        }
    }

    /** Kept segments that {@code s} runs along over its whole length, or null if any part of it is on its own. */
    private static Set<Key> keptAlong(Segment s, Map<Key, Segment> kept, Map<Long, List<Key>> fine) {
        int steps = Math.max(1, (int) Math.ceil(s.lengthMeters / MERGE_SAMPLE_M));
        boolean checkAngle = s.lengthMeters >= MERGE_MIN_ANGLE_LENGTH_M;
        Set<Key> along = new HashSet<>();
        for (int i = 0; i < steps; i++) {
            // interval midpoints, never the ends: an end shared with the next piece of the same road proves nothing
            double t = (i + 0.5) / steps;
            double lat = s.lat1 + (s.lat2 - s.lat1) * t;
            double lng = s.lng1 + (s.lng2 - s.lng1) * t;
            Key nearest = null;
            double best = MERGE_DISTANCE_M;
            int row = cell(lat, MERGE_CELL_DEG);
            int col = cell(lng, MERGE_CELL_DEG);
            for (int r = row - 1; r <= row + 1; r++) {
                for (int c = col - 1; c <= col + 1; c++) {
                    for (Key candidate : fine.getOrDefault(fineCellId(r, c), List.of())) {
                        Segment other = kept.get(candidate);
                        if (checkAngle && !parallel(s, other)) {
                            continue;
                        }
                        double d = distanceToSegmentMeters(lat, lng, other);
                        if (d <= best) {
                            best = d;
                            nearest = candidate;
                        }
                    }
                }
            }
            if (nearest == null) {
                return null;
            }
            along.add(nearest);
        }
        return along;
    }

    private static boolean parallel(Segment a, Segment b) {
        double diff = Math.abs(axis(a) - axis(b));
        return Math.min(diff, 180 - diff) <= MERGE_ANGLE_DEG;
    }

    /** Undirected direction in [0, 180), local flat projection. */
    private static double axis(Segment s) {
        double x = (s.lng2 - s.lng1) * Math.cos(Math.toRadians(s.lat1));
        double y = s.lat2 - s.lat1;
        double deg = Math.toDegrees(Math.atan2(y, x));
        return ((deg % 180) + 180) % 180;
    }

    /**
     * Point–segment distance on a local flat projection (fine at tens of metres); infinite when the point projects
     * beyond the segment's ends (more than {@link #MERGE_END_SLACK_M}) — otherwise the next piece of the same road
     * would count as "running along" the previous one and consecutive pieces would merge away.
     */
    private static double distanceToSegmentMeters(double lat, double lng, Segment s) {
        double kx = Math.cos(Math.toRadians(lat)) * METERS_PER_DEGREE;
        double ax = (s.lng1 - lng) * kx;
        double ay = (s.lat1 - lat) * METERS_PER_DEGREE;
        double bx = (s.lng2 - lng) * kx;
        double by = (s.lat2 - lat) * METERS_PER_DEGREE;
        double dx = bx - ax;
        double dy = by - ay;
        double len2 = dx * dx + dy * dy;
        if (len2 == 0) {
            return Math.hypot(ax, ay);
        }
        double t = -(ax * dx + ay * dy) / len2;
        double slack = MERGE_END_SLACK_M / Math.sqrt(len2);
        if (t < -slack || t > 1 + slack) {
            return Double.POSITIVE_INFINITY;
        }
        t = Math.max(0, Math.min(1, t));
        return Math.hypot(ax + t * dx, ay + t * dy);
    }

    public record Bounds(double minLat, double minLng, double maxLat, double maxLng) {
    }

    // --- building ---

    private static void collect(TrackPart part, Map<Key, double[]> own) {
        List<GeoPoint> points = part.points();
        int last = points.size() - 1;
        for (int i = 0; i < last; i++) {
            double lat1 = round(points.get(i).lat());
            double lng1 = round(points.get(i).lng());
            double lat2 = round(points.get(i + 1).lat());
            double lng2 = round(points.get(i + 1).lng());
            if (lat1 == lat2 && lng1 == lng2) {
                continue;
            }
            double[] geometry = {lat1, lng1, lat2, lng2};
            Key key;
            if (part.matched() && last >= 2 && i == 0) {
                key = partialKey(lat2, lng2, lat1, lng1);
            } else if (part.matched() && last >= 2 && i == last - 1) {
                key = partialKey(lat1, lng1, lat2, lng2);
            } else {
                long a = vertexId(lat1, lng1);
                long b = vertexId(lat2, lng2);
                key = new Key(Math.min(a, b), Math.max(a, b));
            }
            double[] seen = own.get(key);
            if (seen == null || length(geometry) > length(seen)) {
                own.put(key, geometry);
            }
        }
    }

    /** Partial edge keyed by the OSM vertex it touches and its direction away from that vertex. */
    private static Key partialKey(double vertexLat, double vertexLng, double otherLat, double otherLng) {
        // shortcut: a bearing right at a bucket border can split one edge into two keys; widen buckets if seen live
        int bucket = (int) (Geo.bearingDegrees(vertexLat, vertexLng, otherLat, otherLng) / BEARING_BUCKET_DEG);
        return new Key(vertexId(vertexLat, vertexLng), -1L - bucket); // negative second half = partial
    }

    private void increment(Key key, double[] geometry) {
        Segment segment = segments.get(key);
        if (segment == null) {
            segment = new Segment(geometry);
            segments.put(key, segment);
            totalMeters += segment.lengthMeters;
            forEachCell(segment, cell -> index.computeIfAbsent(cell, c -> new HashSet<>()).add(key));
            extendBounds(segment);
        } else if (length(geometry) > segment.lengthMeters) {
            // shortcut: the longest partial stays after its rider is removed (until the count drops to zero);
            // fine visually, keep per-activity geometry if it ever matters
            Segment longer = new Segment(geometry);
            longer.count = segment.count;
            unindex(key, segment);
            totalMeters += longer.lengthMeters - segment.lengthMeters;
            segments.put(key, longer);
            forEachCell(longer, cell -> index.computeIfAbsent(cell, c -> new HashSet<>()).add(key));
            extendBounds(longer);
            segment = longer;
        }
        segment.count++;
        maxCount = Math.max(maxCount, segment.count);
    }

    private void unindex(Key key, Segment segment) {
        forEachCell(segment, cell -> {
            Set<Key> inCell = index.get(cell);
            inCell.remove(key);
            if (inCell.isEmpty()) {
                index.remove(cell);
            }
        });
    }

    private void extendBounds(Segment s) {
        double minLat = Math.min(s.lat1, s.lat2);
        double maxLat = Math.max(s.lat1, s.lat2);
        double minLng = Math.min(s.lng1, s.lng2);
        double maxLng = Math.max(s.lng1, s.lng2);
        bounds = bounds == null
                ? new Bounds(minLat, minLng, maxLat, maxLng)
                : new Bounds(Math.min(bounds.minLat, minLat), Math.min(bounds.minLng, minLng),
                        Math.max(bounds.maxLat, maxLat), Math.max(bounds.maxLng, maxLng));
    }

    private void refresh() {
        if (!stale) {
            return;
        }
        maxCount = 0;
        bounds = null;
        for (Segment segment : segments.values()) {
            maxCount = Math.max(maxCount, segment.count);
            extendBounds(segment);
        }
        stale = false;
    }

    // --- keys and grid ---

    private static final int ROW_OFFSET = 9_100;
    private static final int COL_OFFSET = 18_100;
    private static final long CELL_ROW_STRIDE = 40_000;

    private static double round(double degrees) {
        return Math.round(degrees * COORD_SCALE) / COORD_SCALE;
    }

    /** Non-negative id of a rounded vertex. */
    private static long vertexId(double lat, double lng) {
        long latE6 = Math.round(lat * COORD_SCALE) + 90_000_000L;
        long lngE6 = Math.round(lng * COORD_SCALE) + 180_000_000L;
        return latE6 * 360_000_001L + lngE6;
    }

    private static int cell(double degrees) {
        return cell(degrees, CELL_DEG);
    }

    private static int cell(double degrees, double size) {
        return (int) Math.floor(degrees / size);
    }

    private static long cellId(int row, int col) {
        return (row + ROW_OFFSET) * CELL_ROW_STRIDE + (col + COL_OFFSET);
    }

    private static void forEachCell(Segment s, java.util.function.LongConsumer action) {
        forEachCell(s, CELL_DEG, action, HeatmapAggregator::cellId);
    }

    private static void forEachFineCell(Segment s, java.util.function.LongConsumer action) {
        forEachCell(s, MERGE_CELL_DEG, action, HeatmapAggregator::fineCellId);
    }

    private static long fineCellId(int row, int col) {
        return ((long) row << 32) ^ (col & 0xFFFF_FFFFL);
    }

    private interface CellId {
        long of(int row, int col);
    }

    private static void forEachCell(Segment s, double size, java.util.function.LongConsumer action, CellId id) {
        int minRow = cell(Math.min(s.lat1, s.lat2), size);
        int maxRow = cell(Math.max(s.lat1, s.lat2), size);
        int minCol = cell(Math.min(s.lng1, s.lng2), size);
        int maxCol = cell(Math.max(s.lng1, s.lng2), size);
        for (int row = minRow; row <= maxRow; row++) {
            for (int col = minCol; col <= maxCol; col++) {
                action.accept(id.of(row, col));
            }
        }
    }

    private static double length(double[] g) {
        return Geo.distanceMeters(g[0], g[1], g[2], g[3]);
    }

    private record Key(long a, long b) {
    }

    private static final class Segment {
        final double lat1;
        final double lng1;
        final double lat2;
        final double lng2;
        final double lengthMeters;
        int count;
        /** Only while merging. */
        Set<UUID> riders;

        Segment(double[] g) {
            this(g[0], g[1], g[2], g[3], 0);
        }

        private Segment(double lat1, double lng1, double lat2, double lng2, int count) {
            this.lat1 = lat1;
            this.lng1 = lng1;
            this.lat2 = lat2;
            this.lng2 = lng2;
            this.lengthMeters = Geo.distanceMeters(lat1, lng1, lat2, lng2);
            this.count = count;
        }

        Segment copy() {
            return new Segment(lat1, lng1, lat2, lng2, count);
        }
    }
}
