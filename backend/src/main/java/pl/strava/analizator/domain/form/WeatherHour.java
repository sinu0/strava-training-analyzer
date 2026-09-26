package pl.strava.analizator.domain.form;

import java.time.Instant;

/** One hour of historical weather. Wind direction is meteorological: where the wind blows from. */
public record WeatherHour(Instant time, Double temperatureC, Double windSpeedMs, Double windFromDeg) {
}
