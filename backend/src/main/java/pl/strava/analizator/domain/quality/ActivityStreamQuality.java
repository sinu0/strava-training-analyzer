package pl.strava.analizator.domain.quality;

import java.util.UUID;

/** Stored anomaly verdict of one ride's stream. */
public record ActivityStreamQuality(UUID activityId, SensorType sensor, StreamVerdict verdict, int checkedSamples,
                                    int flaggedSamples, String detectorVersion) {

    public double flaggedShare() {
        return checkedSamples > 0 ? (double) flaggedSamples / checkedSamples : 0.0;
    }
}
