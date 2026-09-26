package pl.strava.analizator.domain.quality;

import java.time.LocalDate;

/** A proposed period (inclusive) in which the power meter persistently disagreed with physics. */
public record SuspectPeriod(LocalDate from, LocalDate to, double medianRatio, int rides) {
}
