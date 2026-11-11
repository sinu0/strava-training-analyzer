package pl.strava.analizator.domain.metrics;

/**
 * Puts a power stream on a 1 Hz time base. Devices record every 1–3 s ("smart recording") and auto-pause
 * drops samples, so sample index ≠ second: windows like 30 s (NP) or 20 min (power curve) must count time.
 */
public final class PowerTimeline {

    /** Longer gaps are treated as a stop (zeros), the same threshold the heart-rate model uses. */
    public static final int MAX_HOLD_SEC = 10;
    private static final int MAX_SPAN_SEC = 4 * 24 * 3600;

    private PowerTimeline() {
    }

    /** Each sample holds until the next one (≤ {@link #MAX_HOLD_SEC}); without a usable time stream returns the input. */
    public static int[] oneHz(int[] time, int[] power) {
        if (power == null) return new int[0];
        if (time == null || time.length != power.length || power.length == 0) return power;
        int start = time[0];
        int span = time[time.length - 1] - start;
        if (span < 0 || span > MAX_SPAN_SEC) return power; // broken clock: better raw than a huge array
        int[] seconds = new int[span + 1];
        for (int i = 0; i < power.length; i++) {
            int from = time[i] - start;
            int to = i + 1 < power.length ? time[i + 1] - start : from + 1;
            if (to - from > MAX_HOLD_SEC) to = from + 1;
            for (int second = Math.max(from, 0); second < Math.min(to, seconds.length); second++) {
                seconds[second] = power[i];
            }
        }
        return seconds;
    }
}
