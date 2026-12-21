package pl.strava.analizator.weather.domain.port;

import java.time.LocalDate;
import java.util.List;

import pl.strava.analizator.weather.domain.CachedDay;

public interface WeatherCacheRepository {

    List<CachedDay> findFrom(String locationName, LocalDate from);

    /** Insert or replace the day of that location. */
    void save(String locationName, double latitude, double longitude, CachedDay day);

    void deleteBefore(LocalDate cutoff);

    void deleteLocation(String locationName);
}
