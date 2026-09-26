package pl.strava.analizator.domain.state;

import java.time.LocalDate;

/**
 * One training block: load descriptors and the change of the heart-rate model's fitness marker (power
 * at 80% HRmax) from its first to its last three weeks. Nullable = not enough data.
 */
public record TrainingBlock(LocalDate from, LocalDate to, double cyclingHoursPerWeek, double tssPerWeek,
                            double strengthSessionsPerWeek, Double meanIntensityFactor, Double powerAt80Change) {
}
