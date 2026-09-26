package pl.strava.analizator.domain.quality;

/** Anomaly check of one stream over its moving samples; {@code flagged} marks rejected samples. */
public record StreamQuality(SensorType sensor, int checkedSamples, int flaggedSamples, StreamVerdict verdict,
                            boolean[] flagged) {

    public double flaggedShare() {
        return checkedSamples > 0 ? (double) flaggedSamples / checkedSamples : 0.0;
    }

    public boolean isFlagged(int index) {
        return flagged != null && index >= 0 && index < flagged.length && flagged[index];
    }

    static StreamQuality missing(SensorType sensor) {
        return new StreamQuality(sensor, 0, 0, StreamVerdict.MISSING, null);
    }
}
