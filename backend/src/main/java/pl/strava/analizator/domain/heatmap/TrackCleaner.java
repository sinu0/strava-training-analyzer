package pl.strava.analizator.domain.heatmap;

import pl.strava.analizator.domain.geo.Geo;
import pl.strava.analizator.domain.geo.GeoPoint;
import java.util.ArrayList;
import java.util.List;

/**
 * Cleans a raw GPS trace for the heatmap / map matcher: drops invalid points, splits at GPS jumps
 * and thins the rest. Streams carry no timestamps here, so a jump is a plain distance threshold.
 */
public final class TrackCleaner {

    /** Consecutive ~1 s samples further apart than this are a GPS jump (≈ 720 km/h); the trace is split, not bridged. */
    public static final double MAX_STEP_M = 200;
    /** Minimum spacing of kept points; first and last point of each piece are always kept. */
    public static final double MIN_SPACING_M = 10;
    /** |lat| and |lng| both below this = the (0,0) "no fix" placeholder. */
    private static final double ZERO_EPSILON = 1e-6;

    private TrackCleaner() {
    }

    /** Continuous pieces of ≥ 2 points, in trace order. */
    public static List<List<GeoPoint>> clean(List<GeoPoint> raw) {
        List<List<GeoPoint>> pieces = new ArrayList<>();
        List<GeoPoint> piece = new ArrayList<>();
        GeoPoint previous = null;
        for (GeoPoint point : raw) {
            if (!isValid(point)) {
                continue;
            }
            if (previous != null && Geo.distanceMeters(previous, point) > MAX_STEP_M) {
                close(piece, previous, pieces);
                piece = new ArrayList<>();
            }
            if (piece.isEmpty() || Geo.distanceMeters(piece.getLast(), point) >= MIN_SPACING_M) {
                piece.add(point);
            }
            previous = point;
        }
        close(piece, previous, pieces);
        return pieces;
    }

    private static void close(List<GeoPoint> piece, GeoPoint last, List<List<GeoPoint>> pieces) {
        if (piece.isEmpty()) {
            return;
        }
        if (!piece.getLast().equals(last)) {
            piece.add(last);
        }
        if (piece.size() >= 2) {
            pieces.add(List.copyOf(piece));
        }
    }

    private static boolean isValid(GeoPoint point) {
        double lat = point.lat();
        double lng = point.lng();
        if (!Double.isFinite(lat) || !Double.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
            return false;
        }
        return Math.abs(lat) >= ZERO_EPSILON || Math.abs(lng) >= ZERO_EPSILON;
    }
}
