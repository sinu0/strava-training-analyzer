package pl.strava.analizator.domain.quality;

import static org.assertj.core.api.Assertions.assertThat;
import static pl.strava.analizator.domain.quality.MovingMaskTest.seconds;

import java.util.Arrays;

import org.junit.jupiter.api.Test;

class StreamAnomalyDetectorTest {

    private static final int N = 1200;
    private final StreamAnomalyDetector detector = new StreamAnomalyDetector();

    @Test
    void cleanPowerIsTrusted() {
        StreamQuality quality = detector.power(seconds(N), noisyPower(), cadence(90), mask());

        assertThat(quality.verdict()).isEqualTo(StreamVerdict.OK);
        assertThat(quality.flaggedShare()).isLessThan(0.01);
    }

    @Test
    void powerSpikesAreFlagged() {
        int[] power = noisyPower();
        for (int i = 300; i < N; i += 5) {
            power[i] = 1900;
        }

        StreamQuality quality = detector.power(seconds(N), power, cadence(90), mask());

        assertThat(quality.isFlagged(300)).isTrue();
        assertThat(quality.verdict()).isEqualTo(StreamVerdict.UNTRUSTED);
    }

    @Test
    void frozenPowerWhilePedallingIsFlagged() {
        int[] power = noisyPower();
        Arrays.fill(power, 400, 700, 237);

        StreamQuality quality = detector.power(seconds(N), power, cadence(90), mask());

        assertThat(quality.isFlagged(500)).isTrue();
        assertThat(quality.verdict()).isEqualTo(StreamVerdict.UNTRUSTED);
    }

    @Test
    void zeroPowerAtHighCadenceIsADropout() {
        int[] power = noisyPower();
        Arrays.fill(power, 400, 420, 0);

        StreamQuality quality = detector.power(seconds(N), power, cadence(90), mask());

        assertThat(quality.isFlagged(410)).isTrue();
        assertThat(quality.verdict()).isEqualTo(StreamVerdict.OK);
    }

    @Test
    void strictModeFlagsARideSoonerDuringSuspectedMeterFailure() {
        int[] power = noisyPower();
        Arrays.fill(power, 400, 480, 0);

        assertThat(detector.power(seconds(N), power, cadence(90), mask()).verdict()).isEqualTo(StreamVerdict.OK);
        assertThat(detector.strict().power(seconds(N), power, cadence(90), mask()).verdict())
                .isEqualTo(StreamVerdict.UNTRUSTED);
    }

    @Test
    void missingStreamIsMissing() {
        assertThat(detector.power(seconds(N), null, cadence(90), mask()).verdict()).isEqualTo(StreamVerdict.MISSING);
    }

    @Test
    void cleanHeartRateIsTrusted() {
        StreamQuality quality = detector.heartRate(seconds(N), heartRate(), cadence(90), mask(), 190);

        assertThat(quality.verdict()).isEqualTo(StreamVerdict.OK);
    }

    @Test
    void impossibleHeartRateJumpsAreFlagged() {
        int[] hr = heartRate();
        for (int i = 300; i < 600; i += 2) {
            hr[i] = 215;
        }

        StreamQuality quality = detector.heartRate(seconds(N), hr, cadence(90), mask(), 190);

        assertThat(quality.isFlagged(300)).isTrue();
        assertThat(quality.verdict()).isEqualTo(StreamVerdict.UNTRUSTED);
    }

    @Test
    void cadenceLockIsFlagged() {
        int[] hr = heartRate();
        int[] cadence = cadence(90);
        for (int i = 300; i < 600; i++) {
            cadence[i] = 88 + i % 3;
            hr[i] = cadence[i] + (i % 2);
        }

        StreamQuality quality = detector.heartRate(seconds(N), hr, cadence, mask(), 190);

        assertThat(quality.isFlagged(450)).isTrue();
        assertThat(quality.verdict()).isEqualTo(StreamVerdict.UNTRUSTED);
    }

    @Test
    void flatHeartRateIsFlagged() {
        int[] hr = heartRate();
        Arrays.fill(hr, 300, 600, 142);

        StreamQuality quality = detector.heartRate(seconds(N), hr, cadence(90), mask(), 190);

        assertThat(quality.isFlagged(450)).isTrue();
    }

    @Test
    void stoppedSamplesAreNotJudged() {
        double[] velocity = velocity();
        Arrays.fill(velocity, 300, 700, 0);
        int[] power = noisyPower();
        Arrays.fill(power, 300, 700, 0);

        StreamQuality quality = detector.power(seconds(N), power, cadence(90),
                MovingMask.of(seconds(N), velocity, null, null));

        assertThat(quality.verdict()).isEqualTo(StreamVerdict.OK);
        assertThat(quality.checkedSamples()).isLessThan(N - 350);
    }

    private static MovingMask mask() {
        return MovingMask.of(seconds(N), velocity(), null, null);
    }

    private static double[] velocity() {
        double[] velocity = new double[N];
        Arrays.fill(velocity, 8.0);
        return velocity;
    }

    private static int[] noisyPower() {
        int[] power = new int[N];
        for (int i = 0; i < N; i++) {
            power[i] = 200 + (int) (30 * Math.sin(i / 7.0)) + (i % 5);
        }
        return power;
    }

    private static int[] heartRate() {
        int[] hr = new int[N];
        for (int i = 0; i < N; i++) {
            hr[i] = 140 + (int) (8 * Math.sin(i / 60.0)) + (i % 3 == 0 ? 1 : 0);
        }
        return hr;
    }

    private static int[] cadence(int value) {
        int[] cadence = new int[N];
        for (int i = 0; i < N; i++) {
            cadence[i] = value + (i % 4) - 2;
        }
        return cadence;
    }
}
