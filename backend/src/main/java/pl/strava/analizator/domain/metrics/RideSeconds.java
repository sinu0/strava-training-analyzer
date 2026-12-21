package pl.strava.analizator.domain.metrics;

import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.quality.domain.MovingMask;

/**
 * How many riding seconds each stream sample stands for: a sample holds until the next one (≤ {@link MovingMask#MAX_GAP_SEC}),
 * stops count 0. Ride averages and halves built on it count time, not samples, and a café stop does not dilute them.
 */
public final class RideSeconds {

    private RideSeconds() {
    }

    /**
     * @param usableOnly also drop the first {@link MovingMask#RESUME_EXCLUSION_SEC} after the start and every stop,
     *                   while heart rate catches up with power
     */
    public static double[] of(Activity activity, int length, boolean usableOnly) {
        int[] time = activity.getTimeStream();
        double[] weights = new double[length];
        if (time == null || time.length < length) {
            java.util.Arrays.fill(weights, 1); // no clock: one sample = one second, as before
            return weights;
        }
        MovingMask mask = MovingMask.of(time, activity.getVelocityStream(), activity.getPowerStream(), activity.getCadenceStream());
        boolean knowsMoving = mask.movingSeconds() > 0; // shortcut: no speed nor cadence (some trainer files) → every sample counts as riding
        for (int i = 0; i < length; i++) {
            boolean riding = !knowsMoving || (usableOnly ? mask.isUsable(i) : mask.isMoving(i));
            if (!riding) continue;
            int hold = i + 1 < time.length ? time[i + 1] - time[i] : 1;
            weights[i] = hold > 0 && hold <= MovingMask.MAX_GAP_SEC ? hold : 1;
        }
        return weights;
    }

    /**
     * Average of the samples whose riding time falls in [fromShare, toShare) of the total, weighted by seconds; NaN when
     * empty. Samples below {@code minValid} (a dropout) still take their share of the time but stay out of the average.
     */
    public static double average(int[] values, double[] weights, double fromShare, double toShare, int minValid) {
        double total = 0;
        for (double weight : weights) total += weight;
        double from = total * fromShare, to = total * toShare, elapsed = 0, sum = 0, seconds = 0;
        for (int i = 0; i < weights.length; i++) {
            double mid = elapsed + weights[i] / 2;
            elapsed += weights[i];
            if (weights[i] == 0 || mid < from || mid >= to || values[i] < minValid) continue;
            sum += values[i] * weights[i];
            seconds += weights[i];
        }
        return seconds > 0 ? sum / seconds : Double.NaN;
    }
}
