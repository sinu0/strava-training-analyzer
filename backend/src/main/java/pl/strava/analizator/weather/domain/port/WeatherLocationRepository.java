package pl.strava.analizator.weather.domain.port;

import java.util.List;
import java.util.Optional;

import pl.strava.analizator.weather.domain.WeatherLocation;

public interface WeatherLocationRepository {

    List<WeatherLocation> findAllByName();

    Optional<WeatherLocation> findByName(String name);

    Optional<WeatherLocation> findActive();

    WeatherLocation save(WeatherLocation location);

    void delete(String name);

    /** Makes the named location the only active one. */
    void activateOnly(String name);
}
