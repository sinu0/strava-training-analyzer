package pl.strava.analizator.weather.domain.port;

import java.time.LocalDate;
import java.util.Map;
import java.util.Optional;

import pl.strava.analizator.weather.domain.SunTimes;
import pl.strava.analizator.weather.domain.WeatherForecast;
import pl.strava.analizator.weather.domain.WeatherObservation;

/** Live weather for a point. Empty means the provider could not be reached or returned unusable data. */
public interface WeatherForecastPort {

    Optional<WeatherObservation> fetchCurrent(double latitude, double longitude);

    /** 8 days of hourly observations and daily summaries; {@code timezone} is an IANA id or "auto". */
    Optional<WeatherForecast> fetchForecast(double latitude, double longitude, String timezone);

    /** Sunrise and sunset per day; empty map when unavailable. */
    Map<LocalDate, SunTimes> fetchSunTimes(double latitude, double longitude);
}
