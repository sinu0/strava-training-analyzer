package pl.strava.analizator.domain.port;

import java.time.LocalDate;
import java.util.Optional;

import pl.strava.analizator.domain.form.HourlyWeather;

/** Past hourly weather for a location; empty when the provider has no data (yet) for that range. */
public interface HistoricalWeatherPort {

    String source();

    Optional<HourlyWeather> fetchHourly(double latitude, double longitude, LocalDate from, LocalDate to);
}
