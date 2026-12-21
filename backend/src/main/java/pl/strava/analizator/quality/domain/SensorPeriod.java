package pl.strava.analizator.quality.domain;

import java.time.LocalDate;
import java.util.UUID;

/** A dated sensor-reliability period; {@code to} is inclusive, {@code null} = open-ended. */
public record SensorPeriod(UUID id, SensorType sensor, LocalDate from, LocalDate to, SensorTrust trust, boolean strict,
                           PeriodStatus status, String source, String note) {

    public boolean covers(SensorType type, LocalDate date) {
        return sensor == type && date != null && !date.isBefore(from) && (to == null || !date.isAfter(to));
    }

    /** Shares at least one day with {@code [otherFrom, otherTo]} (both inclusive; a null end is open). */
    public boolean overlaps(LocalDate otherFrom, LocalDate otherTo) {
        return (otherTo == null || !from.isAfter(otherTo)) && (to == null || !to.isBefore(otherFrom));
    }
}
