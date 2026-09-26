package pl.strava.analizator.domain.port;

import java.util.Map;
import java.util.Set;
import java.util.UUID;

import pl.strava.analizator.domain.form.HourlyWeather;

public interface ActivityWeatherRepository {

    Set<UUID> findActivityIdsWithWeather();

    Map<UUID, HourlyWeather> findByActivityIds(Set<UUID> activityIds);

    void save(UUID activityId, double latitude, double longitude, HourlyWeather weather, String source);
}
