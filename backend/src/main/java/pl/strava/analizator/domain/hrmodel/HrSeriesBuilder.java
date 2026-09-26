package pl.strava.analizator.domain.hrmodel;

import java.time.LocalDate;
import java.util.UUID;

import pl.strava.analizator.domain.quality.MovingMask;
import pl.strava.analizator.domain.quality.StreamQuality;

/** Resamples a ride's 1 Hz streams into {@link HrSeries} bins for the heart-rate model. */
public class HrSeriesBuilder {

    public static final int STEP_SEC = 5;
    static final int MIN_USABLE_BINS = 60;
    static final int MAX_GAP_SEC = 10;

    /** @return the series, or null when there are too few usable bins (e.g. short or broken ride) */
    public HrSeries build(UUID activityId, LocalDate date, int[] time, int[] power, int[] heartRate, MovingMask mask,
                          StreamQuality powerQuality, StreamQuality hrQuality, Double temperatureC, double weight,
                          boolean indoor) {
        if (time == null || power == null || heartRate == null || time.length == 0) {
            return null;
        }
        int length = Math.min(time.length, Math.min(power.length, heartRate.length));
        int start = time[0];
        int bins = (time[length - 1] - start) / STEP_SEC + 1;
        double[] powerSum = new double[bins];
        double[] hrSum = new double[bins];
        int[] count = new int[bins];
        boolean[] bad = new boolean[bins];
        double[] work = new double[bins];
        boolean[] breaks = new boolean[bins];
        breaks[0] = true;
        int lastValidPower = 0;
        for (int i = 0; i < length; i++) {
            int bin = (time[i] - start) / STEP_SEC;
            if (mask.isBreakStart(i) || (i > 0 && time[i] - time[i - 1] > MAX_GAP_SEC) || !mask.isMoving(i)) {
                breaks[bin] = true;
            }
            // a rejected power sample keeps the last valid value so a spike cannot distort the kernel
            int watts = powerQuality.isFlagged(i) ? lastValidPower : power[i];
            if (!powerQuality.isFlagged(i)) {
                lastValidPower = power[i];
            }
            powerSum[bin] += watts;
            hrSum[bin] += heartRate[i];
            count[bin]++;
            if (!mask.isUsable(i) || powerQuality.isFlagged(i) || hrQuality.isFlagged(i)) {
                bad[bin] = true;
            }
            if (i > 0) {
                int gap = Math.min(Math.max(time[i] - time[i - 1], 0), MAX_GAP_SEC);
                work[bin] += Math.max(watts, 0) * gap;
            }
        }
        double[] meanPower = new double[bins];
        double[] meanHr = new double[bins];
        boolean[] usable = new boolean[bins];
        double[] kilojoules = new double[bins];
        double cumulative = 0;
        int usableBins = 0;
        for (int bin = 0; bin < bins; bin++) {
            cumulative += work[bin] / 1000.0;
            kilojoules[bin] = cumulative;
            if (count[bin] > 0) {
                meanPower[bin] = powerSum[bin] / count[bin];
                meanHr[bin] = hrSum[bin] / count[bin];
            }
            // at least 3 samples per 5 s bin, otherwise the recording had a gap
            usable[bin] = count[bin] >= 3 && !bad[bin] && meanHr[bin] > 0;
            if (usable[bin]) {
                usableBins++;
            }
        }
        return usableBins < MIN_USABLE_BINS ? null : new HrSeries(activityId, date, STEP_SEC, meanPower, meanHr, usable,
                kilojoules, temperatureC, weight, breaks, indoor);
    }
}
