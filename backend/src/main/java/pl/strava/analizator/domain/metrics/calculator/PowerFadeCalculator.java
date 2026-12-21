package pl.strava.analizator.domain.metrics.calculator;

import pl.strava.analizator.domain.metrics.ActivityMetricCalculator;
import pl.strava.analizator.domain.metrics.MetricCalculationException;
import pl.strava.analizator.domain.metrics.RideSeconds;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.AthleteProfile;

/**
 * Power fade between the first and last quarter of the activity.
 * Positive values mean power dropped late in the session.
 */
public class PowerFadeCalculator implements ActivityMetricCalculator<Double> {

    private static final int MIN_DURATION_SEC = 2700;

    @Override
    public String metricName() {
        return "power_fade";
    }

    @Override
    public boolean supports(Activity activity) {
        return activity.hasPowerData()
                && activity.getMovingTimeSec() != null
                && activity.getMovingTimeSec() >= MIN_DURATION_SEC;
    }

    @Override
    public String calculatorVersion() {
        return "3"; // 2: no value instead of 0 for missing data; 3: quarters of riding time, stops left out
    }

    @Override
    public Double calculate(Activity activity, AthleteProfile profile) {
        int[] powerStream = activity.getPowerStream();
        if (powerStream == null || powerStream.length < 4) {
            throw new MetricCalculationException("power stream too short for power fade");
        }

        // quarters of the riding time: a stop must not pass for fading
        double[] seconds = RideSeconds.of(activity, powerStream.length, false);
        double firstQuarter = RideSeconds.average(powerStream, seconds, 0, 0.25, Integer.MIN_VALUE);
        double lastQuarter = RideSeconds.average(powerStream, seconds, 0.75, 1, Integer.MIN_VALUE);
        if (!(firstQuarter > 0) || Double.isNaN(lastQuarter)) {
            throw new MetricCalculationException("no power in the first quarter of the ride"); // missing data, not 0 % fade
        }
        return ((firstQuarter - lastQuarter) / firstQuarter) * 100.0;
    }

}
