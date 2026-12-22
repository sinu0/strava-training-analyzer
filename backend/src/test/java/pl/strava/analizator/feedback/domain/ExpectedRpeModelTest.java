package pl.strava.analizator.feedback.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.UUID;

import org.junit.jupiter.api.Test;

class ExpectedRpeModelTest {

    private static final LocalDate START = LocalDate.of(2026, 1, 1);

    @Test
    void noResidualBeforeEnoughEarlierRatings() {
        List<RpeSample> samples = history(20, new Random(1));

        assertThat(new ExpectedRpeModel().residuals(samples)).isEmpty();
    }

    @Test
    void sessionThatFeltHarderThanItsWorkloadHasPositiveResidual() {
        List<RpeSample> samples = history(40, new Random(2));
        UUID hard = UUID.randomUUID();
        // 60 min at IF 0.65 usually feels ~4; this one was rated 8
        samples.add(new RpeSample(hard, START.plusDays(100), "cycling", 60, 0.65, null, 8));

        Map<UUID, Double> residuals = new ExpectedRpeModel().residuals(samples);

        assertThat(residuals.get(hard)).isGreaterThan(2.5);
    }

    @Test
    void usualSessionsHaveSmallResiduals() {
        List<RpeSample> samples = history(80, new Random(3));

        Map<UUID, Double> residuals = new ExpectedRpeModel().residuals(samples);

        double meanAbs = residuals.values().stream().mapToDouble(Math::abs).average().orElse(99);
        assertThat(meanAbs).isLessThan(1.0);
    }

    @Test
    void heartRateSessionsDoNotBendThePowerScale() {
        // the same efforts seen by two sensors: share of HRmax = 0.45 + 0.4 * IF, so the scales need separate slopes
        Random random = new Random(4);
        List<RpeSample> samples = new ArrayList<>();
        for (int i = 0; i < 120; i++) {
            double intensity = 0.5 + random.nextDouble() * 0.5;
            int rpe = (int) Math.round(1 + 8 * (intensity - 0.4));
            samples.add(i % 2 == 0
                    ? new RpeSample(UUID.randomUUID(), START.plusDays(i), "cycling", 60, intensity, null, rpe)
                    : new RpeSample(UUID.randomUUID(), START.plusDays(i), "cycling", 60, null, 0.45 + 0.4 * intensity, rpe));
        }
        UUID easyByPower = UUID.randomUUID();
        UUID easyByHeart = UUID.randomUUID();
        samples.add(new RpeSample(easyByPower, START.plusDays(200), "cycling", 60, 0.55, null, 2));
        samples.add(new RpeSample(easyByHeart, START.plusDays(201), "cycling", 60, null, 0.67, 2));

        Map<UUID, Double> residuals = new ExpectedRpeModel().residuals(samples);

        assertThat(residuals.get(easyByPower)).isCloseTo(0, within(0.6));
        assertThat(residuals.get(easyByHeart)).isCloseTo(0, within(0.8));
    }

    @Test
    void solvesLinearSystem() {
        double[] x = ExpectedRpeModel.solve(new double[][] {{2, 1}, {1, 3}}, new double[] {3, 5});
        assertThat(x[0]).isCloseTo(0.8, within(1e-9));
        assertThat(x[1]).isCloseTo(1.4, within(1e-9));
    }

    /** RPE = 1 + 5 * IF + 1.2 * log(minutes / 30) + noise. */
    private static List<RpeSample> history(int count, Random random) {
        List<RpeSample> samples = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            double minutes = 30 + random.nextInt(150);
            double intensity = 0.55 + random.nextDouble() * 0.4;
            double rpe = 1 + 5 * intensity + 1.2 * Math.log(minutes / 30) + random.nextGaussian() * 0.4 - 1.5;
            samples.add(new RpeSample(UUID.randomUUID(), START.plusDays(i), "cycling", minutes, intensity, null,
                    (int) Math.max(1, Math.min(10, Math.round(rpe)))));
        }
        return samples;
    }
}
