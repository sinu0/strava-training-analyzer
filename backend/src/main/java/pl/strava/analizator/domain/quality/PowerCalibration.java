package pl.strava.analizator.domain.quality;

/** Measured-to-physics power ratio on a ride's climbs; {@code ratio} is null when nothing could be checked. */
public record PowerCalibration(Double ratio, int windows, CalibrationVerdict verdict) {
}
