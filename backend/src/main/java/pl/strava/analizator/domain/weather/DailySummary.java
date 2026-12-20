package pl.strava.analizator.domain.weather;

import java.time.LocalDate;

/** Day aggregates from the provider; a value the provider did not give stays null. */
public record DailySummary(LocalDate date, Double tempMin, Double tempMax, Double precipitationSum,
                           Double windSpeedMax, Integer weatherCode) {}
