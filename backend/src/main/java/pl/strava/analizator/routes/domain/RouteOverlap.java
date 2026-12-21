package pl.strava.analizator.routes.domain;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** How much of a path is "ridden twice": travelled again later (or earlier) along the same road. */
public final class RouteOverlap {

    private static final double CELL_M = 30d;
    private static final double MIN_TRAVEL_GAP_M = 1_000d;

    private RouteOverlap() {
    }

    /**
     * Share (0..1) of the path length whose segments have both ends within ~30 m (same or adjacent
     * 30 m grid cell) of a point of the same path more than 1000 m of travel away.
     */
    public static double repeatedFraction(List<double[]> latLngPolyline) {
        if (latLngPolyline == null || latLngPolyline.size() < 2) {
            return 0d;
        }
        int n = latLngPolyline.size();
        double cosLat0 = Math.cos(Math.toRadians(latLngPolyline.getFirst()[0]));
        double[] x = new double[n];
        double[] y = new double[n];
        double[] cum = new double[n];
        Map<Long, List<Integer>> grid = new HashMap<>();
        for (int i = 0; i < n; i++) {
            x[i] = latLngPolyline.get(i)[1] * 111_320d * cosLat0;
            y[i] = latLngPolyline.get(i)[0] * 110_540d;
            if (i > 0) {
                cum[i] = cum[i - 1] + Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1]);
            }
            grid.computeIfAbsent(cellKey(cell(x[i]), cell(y[i])), key -> new ArrayList<>()).add(i);
        }
        if (cum[n - 1] <= 0d) {
            return 0d;
        }

        boolean[] revisited = new boolean[n];
        for (int i = 0; i < n; i++) {
            revisited[i] = hasDistantNeighbour(i, x, y, cum, grid);
        }
        double repeated = 0d;
        for (int i = 1; i < n; i++) {
            // both ends required, so a coarse loop's closing segment (ending at the start) does not count
            if (revisited[i - 1] && revisited[i]) {
                repeated += cum[i] - cum[i - 1];
            }
        }
        return repeated / cum[n - 1];
    }

    private static boolean hasDistantNeighbour(int i, double[] x, double[] y, double[] cum, Map<Long, List<Integer>> grid) {
        long cx = cell(x[i]);
        long cy = cell(y[i]);
        for (long dx = -1; dx <= 1; dx++) {
            for (long dy = -1; dy <= 1; dy++) {
                for (int j : grid.getOrDefault(cellKey(cx + dx, cy + dy), List.of())) {
                    if (Math.abs(cum[j] - cum[i]) > MIN_TRAVEL_GAP_M) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    private static long cell(double metres) {
        return (long) Math.floor(metres / CELL_M);
    }

    private static long cellKey(long cx, long cy) {
        return (cx << 32) ^ (cy & 0xffffffffL);
    }
}
