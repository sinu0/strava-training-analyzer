package pl.strava.analizator.domain.metrics.calculator;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.within;

import org.junit.jupiter.api.Test;

import pl.strava.analizator.domain.metrics.MetricCalculationException;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.AthleteProfile;

class TrainingStressScoreCalculatorTest {

    private final NormalizedPowerCalculator npCalc = new NormalizedPowerCalculator();
    private final TrainingStressScoreCalculator calculator = new TrainingStressScoreCalculator(npCalc);

    @Test
    void calculate_oneHourAtFtp_tssApprox100() {
        // 1 hour at FTP → TSS ≈ 100
        int[] power = new int[3600];
        for (int i = 0; i < 3600; i++) power[i] = 250;
        Activity activity = Activity.builder()
                .powerStream(power)
                .movingTimeSec(3600)
                .build();
        AthleteProfile profile = AthleteProfile.builder().ftpWatts((short) 250).build();

        double tss = calculator.calculate(activity, profile);
        assertThat(tss).isCloseTo(100.0, within(1.0));
    }

    @Test
    void calculate_recoveryRide_tssBelow50() {
        // 1 hour at 60% FTP → TSS < 50
        int[] power = new int[3600];
        for (int i = 0; i < 3600; i++) power[i] = 150; // 60% of 250
        Activity activity = Activity.builder()
                .powerStream(power)
                .movingTimeSec(3600)
                .build();
        AthleteProfile profile = AthleteProfile.builder().ftpWatts((short) 250).build();

        double tss = calculator.calculate(activity, profile);
        assertThat(tss).isLessThan(50);
    }

    @Test
    void cafeStopIsSkipped_npAndTssCountOnlyTheRiding() {
        // 1 h 200 W + 1 h café + 1 h 200 W at FTP 250: NP 200, TSS 128 (zero-filling gave NP 180 / TSS 104)
        AthleteProfile profile = AthleteProfile.builder().ftpWatts((short) 250).build();
        int[] time = new int[7200];
        int[] power = new int[7200];
        for (int i = 0; i < 7200; i++) {
            time[i] = i < 3600 ? i : i + 3600; // recording paused during the stop
            power[i] = 200;
        }
        Activity paused = Activity.builder().timeStream(time).powerStream(power).movingTimeSec(7200).build();
        assertThat(npCalc.calculate(paused, profile)).isCloseTo(200.0, within(0.5));
        assertThat(calculator.calculate(paused, profile)).isCloseTo(128.0, within(0.5));

        // the same stop recorded (no auto-pause): standing samples at 0 km/h and 0 W
        int[] fullTime = new int[10800];
        int[] fullPower = new int[10800];
        double[] speed = new double[10800];
        for (int i = 0; i < 10800; i++) {
            boolean stopped = i >= 3600 && i < 7200;
            fullTime[i] = i;
            fullPower[i] = stopped ? 0 : 200;
            speed[i] = stopped ? 0 : 8;
        }
        Activity recorded = Activity.builder().timeStream(fullTime).powerStream(fullPower)
                .velocityStream(speed).movingTimeSec(7200).build();
        assertThat(npCalc.calculate(recorded, profile)).isCloseTo(200.0, within(0.5));
        assertThat(calculator.calculate(recorded, profile)).isCloseTo(128.0, within(0.5));
    }

    @Test
    void calculate_noFtp_throwsException() {
        Activity activity = Activity.builder()
                .powerStream(new int[]{200})
                .movingTimeSec(3600)
                .build();
        AthleteProfile profile = AthleteProfile.builder().build();

        assertThatThrownBy(() -> calculator.calculate(activity, profile))
                .isInstanceOf(MetricCalculationException.class);
    }

    @Test
    void supports_returnsFalseWithoutPower() {
        Activity activity = Activity.builder().build();
        assertThat(calculator.supports(activity)).isFalse();
    }
}
