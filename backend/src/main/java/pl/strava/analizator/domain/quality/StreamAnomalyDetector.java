package pl.strava.analizator.domain.quality;

import java.util.Arrays;

import pl.strava.analizator.domain.model.ActivityDataQualityPolicy;

/**
 * Rejects implausible power and heart-rate samples before any physiological modelling. Only moving
 * samples are judged. Thresholds are sensor-sanity heuristics (documented in
 * {@code docs/FORM_MONITORING_SCIENCE.md}); a stream is untrusted for a ride when too many of its
 * samples are rejected. {@link #strict()} lowers that share for periods of a suspected meter failure.
 */
public class StreamAnomalyDetector {

    public static final String VERSION = "stream-anomaly-1";

    static final int SPIKE_MIN_WATTS = 800;
    static final double SPIKE_FACTOR = 3.0;
    static final int MEDIAN_HALF_WINDOW = 15;
    static final int FROZEN_POWER_SEC = 30;
    static final int DROPOUT_MIN_CADENCE = 60;
    static final int MIN_HEARTRATE = 35;
    static final int MAX_HR_MARGIN = 5;
    static final double MAX_HR_RATE_BPM_PER_SEC = 15.0;
    static final int FLAT_HR_SEC = 60;
    static final int CADENCE_LOCK_SEC = 30;
    static final int CADENCE_LOCK_TOLERANCE = 3;
    static final int CADENCE_LOCK_MIN_CADENCE = 60;
    static final double POWER_UNTRUSTED_SHARE = 0.10;
    static final double HR_UNTRUSTED_SHARE = 0.15;
    static final double STRICT_FACTOR = 0.5;

    private final double powerUntrustedShare;
    private final double hrUntrustedShare;

    public StreamAnomalyDetector() {
        this(POWER_UNTRUSTED_SHARE, HR_UNTRUSTED_SHARE);
    }

    private StreamAnomalyDetector(double powerUntrustedShare, double hrUntrustedShare) {
        this.powerUntrustedShare = powerUntrustedShare;
        this.hrUntrustedShare = hrUntrustedShare;
    }

    /** Same checks, but a ride's stream is rejected at half the share of bad samples. */
    public StreamAnomalyDetector strict() {
        return new StreamAnomalyDetector(POWER_UNTRUSTED_SHARE * STRICT_FACTOR, HR_UNTRUSTED_SHARE * STRICT_FACTOR);
    }

    public StreamQuality power(int[] time, int[] power, int[] cadence, MovingMask mask) {
        if (power == null || power.length == 0 || time == null) {
            return StreamQuality.missing(SensorType.POWER);
        }
        int length = Math.min(power.length, time.length);
        boolean[] flagged = new boolean[length];
        for (int i = 0; i < length; i++) {
            if (!mask.isMoving(i)) {
                continue;
            }
            int watts = power[i];
            if (watts < 0 || (watts > 0 && !ActivityDataQualityPolicy.isPlausiblePower(watts, 1))) {
                flagged[i] = true;
            } else if (watts > SPIKE_MIN_WATTS && watts > SPIKE_FACTOR * localMedian(power, i, length)) {
                flagged[i] = true;
            } else if (watts == 0 && value(cadence, i) > DROPOUT_MIN_CADENCE) {
                flagged[i] = true;
            }
        }
        flagFrozenRuns(time, power, cadence, mask, flagged, length);
        return verdict(SensorType.POWER, flagged, mask, length, powerUntrustedShare);
    }

    public StreamQuality heartRate(int[] time, int[] heartRate, int[] cadence, MovingMask mask, Integer maxHeartRate) {
        if (heartRate == null || heartRate.length == 0 || time == null) {
            return StreamQuality.missing(SensorType.HR);
        }
        int length = Math.min(heartRate.length, time.length);
        int upper = (maxHeartRate != null && maxHeartRate > 0 ? maxHeartRate : 220) + MAX_HR_MARGIN;
        boolean[] flagged = new boolean[length];
        for (int i = 0; i < length; i++) {
            if (!mask.isMoving(i)) {
                continue;
            }
            int bpm = heartRate[i];
            if (bpm < MIN_HEARTRATE || bpm > upper) {
                flagged[i] = true;
            } else if (i > 0) {
                int dt = Math.max(1, time[i] - time[i - 1]);
                if (Math.abs(bpm - heartRate[i - 1]) / (double) dt > MAX_HR_RATE_BPM_PER_SEC) {
                    flagged[i] = true;
                }
            }
        }
        flagFlatHeartRate(time, heartRate, mask, flagged, length);
        flagCadenceLock(time, heartRate, cadence, mask, flagged, length);
        return verdict(SensorType.HR, flagged, mask, length, hrUntrustedShare);
    }

    private static void flagFrozenRuns(int[] time, int[] power, int[] cadence, MovingMask mask, boolean[] flagged,
                                       int length) {
        int start = 0;
        for (int i = 1; i <= length; i++) {
            boolean runContinues = i < length && power[i] == power[start] && mask.isMoving(i);
            if (runContinues) {
                continue;
            }
            int end = i - 1;
            if (power[start] > 0 && time[end] - time[start] >= FROZEN_POWER_SEC && varies(cadence, start, end)) {
                Arrays.fill(flagged, start, end + 1, true);
            }
            start = i;
        }
    }

    private static void flagFlatHeartRate(int[] time, int[] heartRate, MovingMask mask, boolean[] flagged, int length) {
        int start = 0;
        for (int i = 1; i <= length; i++) {
            if (i < length && heartRate[i] == heartRate[start] && mask.isMoving(i)) {
                continue;
            }
            int end = i - 1;
            if (mask.isMoving(start) && time[end] - time[start] >= FLAT_HR_SEC) {
                Arrays.fill(flagged, start, end + 1, true);
            }
            start = i;
        }
    }

    private static void flagCadenceLock(int[] time, int[] heartRate, int[] cadence, MovingMask mask, boolean[] flagged,
                                        int length) {
        if (cadence == null) {
            return;
        }
        int start = -1;
        for (int i = 0; i <= length; i++) {
            boolean locked = i < length && i < cadence.length && mask.isMoving(i)
                    && cadence[i] >= CADENCE_LOCK_MIN_CADENCE
                    && Math.abs(heartRate[i] - cadence[i]) <= CADENCE_LOCK_TOLERANCE;
            if (locked) {
                if (start < 0) {
                    start = i;
                }
                continue;
            }
            if (start >= 0 && time[i - 1] - time[start] >= CADENCE_LOCK_SEC) {
                Arrays.fill(flagged, start, i, true);
            }
            start = -1;
        }
    }

    private static StreamQuality verdict(SensorType sensor, boolean[] flagged, MovingMask mask, int length,
                                         double untrustedShare) {
        int checked = 0;
        int rejected = 0;
        for (int i = 0; i < length; i++) {
            if (mask.isMoving(i)) {
                checked++;
                if (flagged[i]) {
                    rejected++;
                }
            }
        }
        if (checked == 0) {
            return new StreamQuality(sensor, 0, 0, StreamVerdict.MISSING, flagged);
        }
        StreamVerdict verdict = (double) rejected / checked > untrustedShare ? StreamVerdict.UNTRUSTED : StreamVerdict.OK;
        return new StreamQuality(sensor, checked, rejected, verdict, flagged);
    }

    private static double localMedian(int[] values, int index, int length) {
        int from = Math.max(0, index - MEDIAN_HALF_WINDOW);
        int to = Math.min(length - 1, index + MEDIAN_HALF_WINDOW);
        int[] window = Arrays.copyOfRange(values, from, to + 1);
        Arrays.sort(window);
        return window[window.length / 2];
    }

    private static boolean varies(int[] values, int from, int to) {
        if (values == null || to >= values.length) {
            return true;
        }
        for (int i = from + 1; i <= to; i++) {
            if (values[i] != values[from]) {
                return true;
            }
        }
        return false;
    }

    private static int value(int[] values, int index) {
        return values != null && index < values.length ? values[index] : 0;
    }
}
