package pl.strava.analizator.domain.model;

import java.time.LocalDate;

/** A metric value of one calendar day. */
public record DailyMetric(LocalDate date, MetricResult result) {
}
