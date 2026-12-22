package pl.strava.analizator.feedback.domain;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import pl.strava.analizator.domain.model.SportTypes;

/**
 * Walk-forward "expected RPE": for every rated session a small ridge regression fitted only on earlier
 * ratings predicts the RPE from duration, intensity and sport. The residual (actual - expected) says
 * how much harder than usual the session felt for the work done - the perceptual side of the fatigue
 * picture (RPE rises at a fixed load under fatigue: Lamberts 2011, Decroix 2018).
 */
public class ExpectedRpeModel {

    public static final int MIN_PRIOR_RATINGS = 30;
    static final double RIDGE = 1.0;
    /** A usual session on either scale; centring keeps the penalised HR offset small. */
    private static final double USUAL_INTENSITY = 0.7;

    /** Residual per activity; sessions with fewer than {@link #MIN_PRIOR_RATINGS} earlier ratings get none. */
    public Map<UUID, Double> residuals(List<RpeSample> samples) {
        List<RpeSample> sorted = samples.stream().sorted(Comparator.comparing(RpeSample::date)).toList();
        Map<UUID, Double> result = new LinkedHashMap<>();
        for (int i = 0; i < sorted.size(); i++) {
            RpeSample sample = sorted.get(i);
            List<RpeSample> prior = new ArrayList<>();
            for (RpeSample candidate : sorted.subList(0, i)) {
                if (candidate.date().isBefore(sample.date())) {
                    prior.add(candidate);
                }
            }
            if (prior.size() < MIN_PRIOR_RATINGS) {
                continue;
            }
            double[] coefficients = fit(prior);
            result.put(sample.activityId(), sample.rpe() - predict(coefficients, sample));
        }
        return result;
    }

    /** Each intensity scale has its own slope; the offset of the HR scale and of "unknown" is a flag. */
    static double[] features(RpeSample sample) {
        boolean cycling = SportTypes.isCycling(sample.sport());
        boolean strength = "strength".equals(sample.sport());
        boolean power = sample.intensityFactor() != null;
        boolean heartRate = !power && sample.hrShare() != null;
        return new double[] {1.0, Math.log(Math.max(1.0, sample.minutes())),
                power ? tenths(sample.intensityFactor()) : 0.0,
                heartRate ? tenths(sample.hrShare()) : 0.0,
                heartRate ? 1.0 : 0.0, !power && !heartRate ? 1.0 : 0.0,
                cycling ? 1.0 : 0.0, strength ? 1.0 : 0.0};
    }

    /** Steps of 10 % from a usual session: as a plain fraction the spread is so small that the penalty halves the slope. */
    private static double tenths(double intensity) {
        return (intensity - USUAL_INTENSITY) * 10;
    }

    private static double[] fit(List<RpeSample> samples) {
        int k = features(samples.get(0)).length;
        double[][] xtx = new double[k][k];
        double[] xty = new double[k];
        for (RpeSample sample : samples) {
            double[] x = features(sample);
            for (int a = 0; a < k; a++) {
                xty[a] += x[a] * sample.rpe();
                for (int b = 0; b < k; b++) {
                    xtx[a][b] += x[a] * x[b];
                }
            }
        }
        for (int a = 1; a < k; a++) {
            xtx[a][a] += RIDGE; // intercept is not penalised
        }
        return solve(xtx, xty);
    }

    private static double predict(double[] coefficients, RpeSample sample) {
        double[] x = features(sample);
        double value = 0;
        for (int i = 0; i < x.length; i++) {
            value += coefficients[i] * x[i];
        }
        return Math.max(1, Math.min(10, value));
    }

    /** Gaussian elimination with partial pivoting (the system is small and regularised). */
    static double[] solve(double[][] a, double[] b) {
        int n = b.length;
        double[][] m = new double[n][n + 1];
        for (int i = 0; i < n; i++) {
            System.arraycopy(a[i], 0, m[i], 0, n);
            m[i][n] = b[i];
        }
        for (int col = 0; col < n; col++) {
            int pivot = col;
            for (int row = col + 1; row < n; row++) {
                if (Math.abs(m[row][col]) > Math.abs(m[pivot][col])) {
                    pivot = row;
                }
            }
            double[] swap = m[col];
            m[col] = m[pivot];
            m[pivot] = swap;
            if (Math.abs(m[col][col]) < 1e-12) {
                continue;
            }
            for (int row = 0; row < n; row++) {
                if (row != col) {
                    double factor = m[row][col] / m[col][col];
                    for (int c = col; c <= n; c++) {
                        m[row][c] -= factor * m[col][c];
                    }
                }
            }
        }
        double[] x = new double[n];
        for (int i = 0; i < n; i++) {
            x[i] = Math.abs(m[i][i]) < 1e-12 ? 0.0 : m[i][n] / m[i][i];
        }
        return x;
    }
}
