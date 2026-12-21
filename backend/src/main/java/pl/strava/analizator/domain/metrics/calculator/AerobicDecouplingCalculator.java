package pl.strava.analizator.domain.metrics.calculator;

import pl.strava.analizator.domain.metrics.ActivityMetricCalculator;
import pl.strava.analizator.domain.metrics.MetricCalculationException;
import pl.strava.analizator.domain.metrics.RideSeconds;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.AthleteProfile;

/**
 * Aerobic Decoupling: measures cardiac drift by comparing NP:HR ratio
 * between first and second half of activity.
 * Decoupling% = ((Pa:HRa - Pb:HRb) / Pa:HRa) × 100
 * > 5% = poor aerobic endurance, < 5% = good aerobic base.
 */
public class AerobicDecouplingCalculator implements ActivityMetricCalculator<Double> {

    private static final int MIN_DURATION_SEC = 1800; // 30 minutes minimum

    @Override
    public String metricName() {
        return "aerobic_decoupling";
    }

    @Override
    public boolean supports(Activity activity) {
        return activity.hasPowerData() && activity.hasHeartrateData()
                && activity.getMovingTimeSec() != null
                && activity.getMovingTimeSec() >= MIN_DURATION_SEC;
    }

    @Override
    public String calculatorVersion() {
        return "4"; // 2: no value instead of 0 for missing data; 3: halves of riding time, stops left out; 4: 0 bpm skipped
    }

    @Override
    public Double calculate(Activity activity, AthleteProfile profile) {
        int[] powerStream = activity.getPowerStream();
        int[] hrStream = activity.getHeartrateStream();

        int len = Math.min(powerStream.length, hrStream.length);
        // halves of the riding time, stops and the heart-rate catch-up after each start left out
        double[] seconds = RideSeconds.of(activity, len, true);
        double firstHalfPower = RideSeconds.average(powerStream, seconds, 0, 0.5, Integer.MIN_VALUE);
        double firstHalfHr = RideSeconds.average(hrStream, seconds, 0, 0.5, 1);
        double secondHalfPower = RideSeconds.average(powerStream, seconds, 0.5, 1, Integer.MIN_VALUE);
        double secondHalfHr = RideSeconds.average(hrStream, seconds, 0.5, 1, 1); // 0 bpm: strap dropout (Strava null)

        // no heart rate or power in a half is missing data, not a perfect 0 % decoupling
        if (!(firstHalfHr > 0) || !(secondHalfHr > 0) || Double.isNaN(secondHalfPower)) {
            throw new MetricCalculationException("heart rate missing in one half of the ride");
        }

        double ratioFirst = firstHalfPower / firstHalfHr;
        double ratioSecond = secondHalfPower / secondHalfHr;

        if (!(ratioFirst > 0)) {
            throw new MetricCalculationException("no power in the first half of the ride");
        }

        return ((ratioFirst - ratioSecond) / ratioFirst) * 100.0;
    }

}
