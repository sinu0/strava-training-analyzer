package pl.strava.analizator.heatmap.domain;

import pl.strava.analizator.domain.geo.Geo;
import pl.strava.analizator.domain.geo.GeoPoint;
import java.util.ArrayList;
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
 * Mutable and not thread-safe — the service mutates a {@link #copy()} and publishes it (copy-on-write).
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
    /** Side of the squares compared to find where most riding happens (≈ 28 km north–south). */
    private static final double AREA_DEG = 0.25;

    private final Map<Key, Segment> segments;
    private final Map<UUID, Set<Key>> keysByActivity;
    private final Map<Long, Set<Key>> index;
    private double totalMeters;
    private int maxCount;
    /** max may be stale (too large) after a remove; recomputed on the next query. */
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

    /**
     * Box around the area with the most ridden kilometres (its square and the eight around it), or null when empty:
     * one far trip must not open the map on a whole country.
     */
    public Bounds bounds() {
        Map<Area, Double> ridden = new HashMap<>();
        for (Segment s : segments.values()) {
            ridden.merge(Area.of(s), s.count * s.lengthMeters, Double::sum);
        }
        Area main = ridden.entrySet().stream().max(Map.Entry.comparingByValue()).map(Map.Entry::getKey).orElse(null);
        Bounds box = null;
        for (Segment s : segments.values()) {
            if (Area.of(s).touches(main)) {
                double minLat = Math.min(s.lat1, s.lat2);
                double maxLat = Math.max(s.lat1, s.lat2);
                double minLng = Math.min(s.lng1, s.lng2);
                double maxLng = Math.max(s.lng1, s.lng2);
                box = box == null
                        ? new Bounds(minLat, minLng, maxLat, maxLng)
                        : new Bounds(Math.min(box.minLat, minLat), Math.min(box.minLng, minLng),
                                Math.max(box.maxLat, maxLat), Math.max(box.maxLng, maxLng));
            }
        }
        return box;
    }

    private record Area(int row, int col) {
        static Area of(Segment s) {
            return new Area((int) Math.floor(s.lat1 / AREA_DEG), (int) Math.floor(s.lng1 / AREA_DEG));
        }

        boolean touches(Area other) {
            return Math.abs(row - other.row) <= 1 && Math.abs(col - other.col) <= 1;
        }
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
     * Metres of a {@code [lat, lng]} polyline lying on ridden segments: a step counts when its midpoint is within
     * {@code radiusM} of any segment. Read-only, safe on a published snapshot.
     */
    public double familiarMeters(List<double[]> polyline, double radiusM) {
        if (segments.isEmpty()) {
            return 0;
        }
        double meters = 0;
        double dLat = radiusM / Geo.METERS_PER_DEGREE;
        for (int i = 1; i < polyline.size(); i++) {
            double[] a = polyline.get(i - 1);
            double[] b = polyline.get(i);
            double lat = (a[0] + b[0]) / 2;
            double lng = (a[1] + b[1]) / 2;
            double dLng = dLat / Math.cos(Math.toRadians(lat));
            for (HeatmapSegmentView s : segmentsIn(lat - dLat, lng - dLng, lat + dLat, lng + dLng)) {
                if (Geo.pointToSegmentMeters(lat, lng, s.lat1(), s.lng1(), s.lat2(), s.lng2()) <= radiusM) {
                    meters += Geo.distanceMeters(a[0], a[1], b[0], b[1]);
                    break;
                }
            }
        }
        return meters;
    }

    /** Deep copy, for copy-on-write publishing. */
    public HeatmapAggregator copy() {
        Map<Key, Segment> segmentsCopy = new HashMap<>(segments.size() * 4 / 3 + 1);
        segments.forEach((key, s) -> segmentsCopy.put(key, s.copy()));
        Map<UUID, Set<Key>> activitiesCopy = new HashMap<>(keysByActivity); // per-activity sets are never mutated
        Map<Long, Set<Key>> indexCopy = new HashMap<>(index.size() * 4 / 3 + 1);
        index.forEach((cell, keys) -> indexCopy.put(cell, new HashSet<>(keys)));
        HeatmapAggregator copy = new HeatmapAggregator(segmentsCopy, activitiesCopy, indexCopy);
        copy.totalMeters = totalMeters;
        copy.maxCount = maxCount;
        copy.stale = stale;
        return copy;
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
        } else if (length(geometry) > segment.lengthMeters) {
            // shortcut: the longest partial stays after its rider is removed (until the count drops to zero);
            // fine visually, keep per-activity geometry if it ever matters
            Segment longer = new Segment(geometry);
            longer.count = segment.count;
            unindex(key, segment);
            totalMeters += longer.lengthMeters - segment.lengthMeters;
            segments.put(key, longer);
            forEachCell(longer, cell -> index.computeIfAbsent(cell, c -> new HashSet<>()).add(key));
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

    private void refresh() {
        if (!stale) {
            return;
        }
        maxCount = 0;
        for (Segment segment : segments.values()) {
            maxCount = Math.max(maxCount, segment.count);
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
        return (int) Math.floor(degrees / CELL_DEG);
    }

    private static long cellId(int row, int col) {
        return (row + ROW_OFFSET) * CELL_ROW_STRIDE + (col + COL_OFFSET);
    }

    private static void forEachCell(Segment s, java.util.function.LongConsumer action) {
        int minRow = cell(Math.min(s.lat1, s.lat2));
        int maxRow = cell(Math.max(s.lat1, s.lat2));
        int minCol = cell(Math.min(s.lng1, s.lng2));
        int maxCol = cell(Math.max(s.lng1, s.lng2));
        for (int row = minRow; row <= maxRow; row++) {
            for (int col = minCol; col <= maxCol; col++) {
                action.accept(cellId(row, col));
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
