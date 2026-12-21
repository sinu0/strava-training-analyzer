package pl.strava.analizator.domain.metrics.calculator;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import org.junit.jupiter.api.Test;

import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.AthleteProfile;

class PowerFadeCalculatorTest {

    private final PowerFadeCalculator calculator = new PowerFadeCalculator();

    @Test
    void supports_falseWhenTooShort() {
        Activity activity = Activity.builder()
                .powerStream(new int[]{200, 200, 200, 200})
                .movingTimeSec(1200)
                .build();

        assertThat(calculator.supports(activity)).isFalse();
    }

    @Test
    void calculate_steadyRide_returnsNearZero() {
        int[] power = new int[120];
        for (int i = 0; i < power.length; i++) {
            power[i] = 220;
        }
        Activity activity = Activity.builder()
                .powerStream(power)
                .movingTimeSec(3600)
                .build();

        double fade = calculator.calculate(activity, AthleteProfile.builder().build());

        assertThat(fade).isCloseTo(0.0, within(0.1));
    }

    @Test
    void calculate_lastQuarterDropsPower_returnsPositiveFade() {
        int[] power = new int[120];
        for (int i = 0; i < 90; i++) {
            power[i] = 240;
        }
        for (int i = 90; i < 120; i++) {
            power[i] = 195;
        }
        Activity activity = Activity.builder()
                .powerStream(power)
                .movingTimeSec(3600)
                .build();

        double fade = calculator.calculate(activity, AthleteProfile.builder().build());

        assertThat(fade).isGreaterThan(15.0);
    }

    @Test
    void noPowerInTheFirstQuarterIsMissingDataNotZeroFade() {
        Activity activity = Activity.builder().powerStream(new int[]{0, 0, 200, 200, 200, 200, 200, 200}).build();
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> calculator.calculate(activity, null))
                .isInstanceOf(pl.strava.analizator.domain.metrics.MetricCalculationException.class);
    }

    @Test
    void aCafeStopIsNotFading() {
        assertThat(calculator.calculate(steadyRideWithACafeStop(), null)).isCloseTo(0.0, within(0.1));
    }

    /** 1 h steady at 200 W / 140 bpm / 8 m/s, with a 15 min stop (0 W, 90 bpm, standing) after 45 min, sampled every second. */
    private static Activity steadyRideWithACafeStop() {
        int n = 3600 + 900;
        int[] time = new int[n], power = new int[n], hr = new int[n];
        double[] speed = new double[n];
        for (int i = 0; i < n; i++) {
            boolean stopped = i >= 2700 && i < 3600;
            time[i] = i;
            power[i] = stopped ? 0 : 200;
            hr[i] = stopped ? 90 : 140;
            speed[i] = stopped ? 0 : 8;
        }
        return Activity.builder().timeStream(time).powerStream(power).heartrateStream(hr).velocityStream(speed).build();
    }
}
