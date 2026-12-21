package pl.strava.analizator.domain.metrics;

/**
 * Puts a power stream on a 1 Hz time base. Devices record every 1–3 s ("smart recording") and auto-pause
 * drops samples, so sample index ≠ second: windows like 30 s (NP) or 20 min (power curve) must count time.
 */
public final class PowerTimeline {

    /** Longer gaps are treated as a stop (zeros), the same threshold the heart-rate model uses. */
    public static final int MAX_HOLD_SEC = 10;
    /** Slower than this with no power counts as standing (same threshold as {@code MovingMask}). */
    public static final double MIN_MOVING_SPEED_MS = 1.0;
    private static final int MAX_SPAN_SEC = 4 * 24 * 3600;

    private PowerTimeline() {
    }

    /** Each sample holds until the next one (≤ {@link #MAX_HOLD_SEC}); without a usable time stream returns the input. */
    public static int[] oneHz(int[] time, int[] power) {
        if (power == null) return new int[0];
        int[] sample = sampleBySecond(time, power.length);
        if (sample == null) return power;
        int[] seconds = new int[sample.length];
        for (int second = 0; second < sample.length; second++) {
            seconds[second] = sample[second] < 0 ? 0 : power[sample[second]];
        }
        return seconds;
    }

    /**
     * Like {@link #oneHz(int[], int[])} but only the seconds ridden, for NP: gaps &gt; {@link #MAX_HOLD_SEC} and
     * samples standing (speed ≤ {@link #MIN_MOVING_SPEED_MS} and 0 W) are dropped, not zero-filled, so a café stop
     * does not dilute NP. Coasting while moving stays as 0 W. Without a matching speed stream only gaps are dropped.
     */
    public static int[] movingOneHz(int[] time, int[] power, double[] velocity) {
        if (power == null) return new int[0];
        boolean speed = velocity != null && velocity.length == power.length;
        int[] sample = sampleBySecond(time, power.length);
        java.util.stream.IntStream indexes = sample == null
                ? java.util.stream.IntStream.range(0, power.length)
                : java.util.Arrays.stream(sample).filter(i -> i >= 0);
        return indexes.filter(i -> !speed || velocity[i] > MIN_MOVING_SPEED_MS || power[i] > 0)
                .map(i -> power[i]).toArray();
    }

    /** The same 1 Hz hold for a decimal stream (speed). */
    public static double[] oneHz(int[] time, double[] values) {
        if (values == null) return new double[0];
        int[] sample = sampleBySecond(time, values.length);
        if (sample == null) return values;
        double[] seconds = new double[sample.length];
        for (int second = 0; second < sample.length; second++) {
            seconds[second] = sample[second] < 0 ? 0 : values[sample[second]];
        }
        return seconds;
    }

    /** For each second, the index of the sample that holds it (−1 inside a stop); null when the time stream is unusable. */
    private static int[] sampleBySecond(int[] time, int length) {
        if (time == null || time.length != length || length == 0) return null;
        int start = time[0];
        int span = time[length - 1] - start;
        if (span < 0 || span > MAX_SPAN_SEC) return null; // broken clock: better raw than a huge array
        int[] sample = new int[span + 1];
        java.util.Arrays.fill(sample, -1);
        for (int i = 0; i < length; i++) {
            int from = time[i] - start;
            int to = i + 1 < length ? time[i + 1] - start : from + 1;
            if (to - from > MAX_HOLD_SEC) to = from + 1;
            for (int second = Math.max(from, 0); second < Math.min(to, sample.length); second++) {
                sample[second] = i;
            }
        }
        return sample;
    }
}
