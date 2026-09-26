package pl.strava.analizator.domain.hrmodel;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.time.LocalDate;
import java.util.Arrays;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import pl.strava.analizator.domain.quality.MovingMask;
import pl.strava.analizator.domain.quality.SensorType;
import pl.strava.analizator.domain.quality.StreamQuality;
import pl.strava.analizator.domain.quality.StreamVerdict;

class HrSeriesBuilderTest {

    private static final int N = 1200;
    private final HrSeriesBuilder builder = new HrSeriesBuilder();

    @Test
    void averagesFiveSecondBinsAndAccumulatesWork() {
        HrSeries series = build(clean(N), noFlags(), noFlags());

        assertThat(series.power()).hasSize(N / 5);
        assertThat(series.power()[30]).isCloseTo(200.0, within(1e-9));
        assertThat(series.heartRate()[30]).isCloseTo(140.0, within(1e-9));
        assertThat(series.kilojoules()[series.kilojoules().length - 1]).isCloseTo(200.0 * (N - 1) / 1000, within(1e-6));
        assertThat(series.weight()).isEqualTo(0.5);
    }

    @Test
    void startLagAndRejectedSamplesAreNotUsable() {
        boolean[] hrFlags = noFlags();
        hrFlags[600] = true;

        HrSeries series = build(clean(N), noFlags(), hrFlags);

        assertThat(series.usable()[0]).isFalse(); // HR lag after the start
        assertThat(series.usable()[600 / 5]).isFalse();
        assertThat(series.usable()[700 / 5]).isTrue();
    }

    @Test
    void rejectedPowerSamplesDoNotBreakTheKernelNorDistortPower() {
        int[][] streams = clean(N);
        streams[1][602] = 1900;
        boolean[] powerFlags = noFlags();
        powerFlags[602] = true;

        HrSeries series = build(streams, powerFlags, noFlags());

        assertThat(series.usable()[600 / 5]).isFalse();
        assertThat(series.breaks()[600 / 5]).isFalse();
        assertThat(series.power()[600 / 5]).isCloseTo(200.0, within(1e-9));
        assertThat(series.breaks()[0]).isTrue();
    }

    @Test
    void tooShortRideGivesNoSeries() {
        int[] time = MovingMaskSeconds.of(200);
        int[] power = new int[200];
        int[] hr = new int[200];
        Arrays.fill(power, 200);
        Arrays.fill(hr, 140);
        MovingMask mask = MovingMask.of(time, velocity(200), power, null);

        assertThat(builder.build(UUID.randomUUID(), LocalDate.of(2026, 5, 1), time, power, hr, mask,
                quality(SensorType.POWER, new boolean[200]), quality(SensorType.HR, new boolean[200]), 15.0, 1.0, false)).isNull();
    }

    private HrSeries build(int[][] streams, boolean[] powerFlags, boolean[] hrFlags) {
        MovingMask mask = MovingMask.of(streams[0], velocity(N), streams[1], null);
        return builder.build(UUID.randomUUID(), LocalDate.of(2026, 5, 1), streams[0], streams[1], streams[2], mask,
                quality(SensorType.POWER, powerFlags), quality(SensorType.HR, hrFlags), 15.0, 0.5, false);
    }

    private static int[][] clean(int n) {
        int[] power = new int[n];
        int[] hr = new int[n];
        Arrays.fill(power, 200);
        Arrays.fill(hr, 140);
        return new int[][] {MovingMaskSeconds.of(n), power, hr};
    }

    private static boolean[] noFlags() {
        return new boolean[N];
    }

    private static double[] velocity(int n) {
        double[] velocity = new double[n];
        Arrays.fill(velocity, 8.0);
        return velocity;
    }

    private static StreamQuality quality(SensorType sensor, boolean[] flags) {
        return new StreamQuality(sensor, flags.length, 0, StreamVerdict.OK, flags);
    }

    private static final class MovingMaskSeconds {
        static int[] of(int n) {
            int[] time = new int[n];
            for (int i = 0; i < n; i++) {
                time[i] = i;
            }
            return time;
        }
    }
}
