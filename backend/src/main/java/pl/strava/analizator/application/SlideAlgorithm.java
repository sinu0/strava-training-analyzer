package pl.strava.analizator.application;

import org.springframework.stereotype.Component;
import pl.strava.analizator.domain.model.HeatmapPoint;

import java.util.ArrayList;
import java.util.List;

/**
 * Java port of the paulmach/slide algorithm (https://github.com/paulmach/slide).
 * Slides a coarse polyline to align with GPS density data.
 * Works in lat/lon degrees at the scale of individual roads.
 */
@Component
public class SlideAlgorithm {

    private static final double GRADIENT_SCALE  = 5.0;
    private static final double DISTANCE_SCALE  = 0.1;
    private static final double ANGLE_SCALE     = 0.005;
    private static final double MOMENTUM_SCALE  = 0.2;
    private static final int    MIN_LOOPS       = 20;
    private static final int    MAX_LOOPS       = 80;
    private static final double THRESHOLD_EPS   = 0.0005;
    private static final double SCORE_SMOOTH    = 0.2;

    // ~4m in degrees at 50°N; segments are ~30m, so 3-4 resample points per segment

    public interface DensitySurface {
        /** Returns gradient vector pointing toward higher density. Works in lat/lon degrees. */
        HeatmapPoint gradientAt(HeatmapPoint p);
        /** Returns density value [0, 1] at this point. */
        double valueAt(HeatmapPoint p);
    }

    static List<HeatmapPoint> rdpSimplify(List<HeatmapPoint> pts, double epsilon) {
        if (pts.size() <= 2) return new ArrayList<>(pts);
        int maxIdx = 0;
        double maxDist = 0;
        for (int i = 1; i < pts.size() - 1; i++) {
            double d = perpendicularDistance(pts.get(i), pts.get(0), pts.get(pts.size() - 1));
            if (d > maxDist) { maxDist = d; maxIdx = i; }
        }
        if (maxDist <= epsilon) {
            return List.of(pts.get(0), pts.get(pts.size() - 1));
        }
        List<HeatmapPoint> left  = rdpSimplify(pts.subList(0, maxIdx + 1), epsilon);
        List<HeatmapPoint> right = rdpSimplify(pts.subList(maxIdx, pts.size()), epsilon);
        List<HeatmapPoint> result = new ArrayList<>(left);
        result.addAll(right.subList(1, right.size()));
        return result;
    }

    private static double perpendicularDistance(HeatmapPoint p, HeatmapPoint a, HeatmapPoint b) {
        HeatmapPoint ab = b.subtract(a);
        double len = ab.magnitude();
        if (len < 1e-12) return p.subtract(a).magnitude();
        HeatmapPoint ap = p.subtract(a);
        double t = ap.dot(ab) / (len * len);
        HeatmapPoint proj = a.add(ab.scale(t));
        return p.subtract(proj).magnitude();
    }

}
