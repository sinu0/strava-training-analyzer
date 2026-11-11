package pl.strava.analizator.domain.metrics.calculator;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import org.junit.jupiter.api.Test;

import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.vo.BestEfforts;

class PowerCurveCalculatorTest {

    private final PowerCurveCalculator calculator = new PowerCurveCalculator();

    @Test
    void supports_trueWithPower() {
        Activity activity = Activity.builder().powerStream(new int[]{200}).build();
        assertThat(calculator.supports(activity)).isTrue();
    }

    @Test
    void supports_falseWithoutPower() {
        Activity activity = Activity.builder().build();
        assertThat(calculator.supports(activity)).isFalse();
    }

    @Test
    void calculate_constantPower_effortsEqualPower() {
        // 120 seconds of constant 250W
        int[] power = new int[120];
        for (int i = 0; i < 120; i++) power[i] = 250;
        Activity activity = Activity.builder().powerStream(power).build();
        AthleteProfile profile = AthleteProfile.builder().build();

        BestEfforts result = calculator.calculate(activity, profile);
        assertThat(result.getEffort(1)).isCloseTo(250.0, within(0.1));
        assertThat(result.getEffort(5)).isCloseTo(250.0, within(0.1));
        assertThat(result.getEffort(60)).isCloseTo(250.0, within(0.1));
    }

    @Test
    void calculate_shortActivity_noLongEfforts() {
        // Only 10 seconds → no efforts for 30s, 60s etc.
        int[] power = new int[10];
        for (int i = 0; i < 10; i++) power[i] = 300;
        Activity activity = Activity.builder().powerStream(power).build();
        AthleteProfile profile = AthleteProfile.builder().build();

        BestEfforts result = calculator.calculate(activity, profile);
        assertThat(result.getEffort(1)).isNotNull();
        assertThat(result.getEffort(5)).isNotNull();
        assertThat(result.getEffort(10)).isNotNull();
        assertThat(result.getEffort(30)).isNull(); // Activity too short
    }

    @Test
    void calculate_spikePower_best5sReflectsSpike() {
        // 120 seconds mostly 200W, but 5-second burst of 800W
        int[] power = new int[120];
        for (int i = 0; i < 120; i++) power[i] = 200;
        for (int i = 50; i < 55; i++) power[i] = 800;
        Activity activity = Activity.builder().powerStream(power).build();
        AthleteProfile profile = AthleteProfile.builder().build();

        BestEfforts result = calculator.calculate(activity, profile);
        assertThat(result.getEffort(5)).isCloseTo(800.0, within(1.0));
        // 1-minute best should include the spike but be much lower
        assertThat(result.getEffort(60)).isLessThan(300);
    }

    @Test
    void calculate_multipleActivities_correctBestEfforts() {
        // Verify best efforts reflect the maximum power found
        int[] power = new int[3600]; // 1 hour
        for (int i = 0; i < 3600; i++) power[i] = 200;
        // Insert a 5-minute peak at 350W
        for (int i = 1000; i < 1300; i++) power[i] = 350;

        Activity activity = Activity.builder().powerStream(power).build();
        AthleteProfile profile = AthleteProfile.builder().build();

        BestEfforts result = calculator.calculate(activity, profile);
        assertThat(result.getEffort(300)).isCloseTo(350.0, within(0.1)); // 5min best = 350W
        assertThat(result.getEffort(3600)).isGreaterThan(200); // 60min includes peak
    }

    /** steady {@code watts} sampled every {@code step} seconds, optionally after a time offset */
    private static void steady(java.util.List<Integer> time, java.util.List<Integer> power, int fromSec, int durationSec, int step, int watts) {
        for (int t = fromSec; t < fromSec + durationSec; t += step) { time.add(t); power.add(watts); }
    }

    private static pl.strava.analizator.domain.model.Activity ride(java.util.List<Integer> time, java.util.List<Integer> power) {
        return pl.strava.analizator.domain.model.Activity.builder()
                .timeStream(time.stream().mapToInt(Integer::intValue).toArray())
                .powerStream(power.stream().mapToInt(Integer::intValue).toArray())
                .deviceWatts(true).build();
    }

    @Test
    void autoPausedRideDoesNotGlueTwoEffortsIntoOneTwentyMinutes() {
        var time = new java.util.ArrayList<Integer>(); var power = new java.util.ArrayList<Integer>();
        steady(time, power, 0, 600, 1, 300);
        steady(time, power, 600 + 900, 600, 1, 300); // 15 min auto-pause: no samples
        var efforts = new PowerCurveCalculator().calculate(ride(time, power), null).getEfforts();
        org.assertj.core.api.Assertions.assertThat(efforts.get(1200)).isLessThan(300.0);
        org.assertj.core.api.Assertions.assertThat(efforts.get(600)).isEqualTo(300.0);
    }

    @Test
    void threeSecondRecordingCountsSecondsNotSamples() {
        var time = new java.util.ArrayList<Integer>(); var power = new java.util.ArrayList<Integer>();
        steady(time, power, 0, 1800, 3, 250); // 30 min, 600 samples
        var efforts = new PowerCurveCalculator().calculate(ride(time, power), null).getEfforts();
        org.assertj.core.api.Assertions.assertThat(efforts.get(1200)).isEqualTo(250.0);
        org.assertj.core.api.Assertions.assertThat(efforts).doesNotContainKey(3600);
    }
}
