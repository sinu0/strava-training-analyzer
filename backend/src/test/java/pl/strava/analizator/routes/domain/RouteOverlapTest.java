package pl.strava.analizator.routes.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;

class RouteOverlapTest {

    @Test
    void straightLineIsNotRepeated() {
        assertThat(RouteOverlap.repeatedFraction(path(new double[]{50.0, 19.9}, new double[]{50.0, 20.1})))
                .isLessThan(0.05);
    }

    @Test
    void outAndBackIsAlmostFullyRepeated() {
        assertThat(RouteOverlap.repeatedFraction(path(
                new double[]{50.0, 19.9}, new double[]{50.0, 20.1}, new double[]{50.0, 19.9})))
                .isGreaterThan(0.9);
    }

    @Test
    void squareLoopIsNotRepeated() {
        assertThat(RouteOverlap.repeatedFraction(path(
                new double[]{50.0, 19.9}, new double[]{50.0, 20.0}, new double[]{50.07, 20.0},
                new double[]{50.07, 19.9}, new double[]{50.0, 19.9})))
                .isLessThan(0.05);
    }

    @Test
    void coarseClosedLoopDoesNotCountItsClosingSegment() {
        assertThat(RouteOverlap.repeatedFraction(List.of(
                new double[]{50.0, 19.0}, new double[]{50.0, 19.1}, new double[]{50.1, 19.1},
                new double[]{50.1, 19.0}, new double[]{50.0, 19.0})))
                .isZero();
    }

    @Test
    void degenerateInputIsZero() {
        assertThat(RouteOverlap.repeatedFraction(null)).isZero();
        assertThat(RouteOverlap.repeatedFraction(List.of())).isZero();
        assertThat(RouteOverlap.repeatedFraction(List.<double[]>of(new double[]{50.0, 19.9}))).isZero();
        assertThat(RouteOverlap.repeatedFraction(List.of(new double[]{50.0, 19.9}, new double[]{50.0, 19.9}))).isZero();
    }

    /** Dense polyline (~10 m spacing) through the given corners, like a routing engine or GPS track. */
    static List<double[]> path(double[]... corners) {
        List<double[]> points = new ArrayList<>();
        points.add(corners[0]);
        for (int c = 1; c < corners.length; c++) {
            double[] from = corners[c - 1];
            double[] to = corners[c];
            double metres = Math.hypot((to[0] - from[0]) * 110_540d, (to[1] - from[1]) * 71_500d);
            int steps = Math.max(1, (int) (metres / 10d));
            for (int s = 1; s <= steps; s++) {
                double t = (double) s / steps;
                points.add(new double[]{from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t});
            }
        }
        return points;
    }
}
