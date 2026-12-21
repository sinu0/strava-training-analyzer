package pl.strava.analizator.quality.domain;

import java.time.LocalDate;
import java.util.UUID;

/** Stored climb calibration of one ride's power meter. */
public record ActivityCalibration(UUID activityId, LocalDate date, Double ratio, int windows, CalibrationVerdict verdict,
                                  Double systemMassKg) {
}
