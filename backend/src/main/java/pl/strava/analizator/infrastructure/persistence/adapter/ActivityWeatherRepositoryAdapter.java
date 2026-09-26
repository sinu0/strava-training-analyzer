package pl.strava.analizator.infrastructure.persistence.adapter;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.form.HourlyWeather;
import pl.strava.analizator.domain.form.WeatherHour;
import pl.strava.analizator.domain.port.ActivityWeatherRepository;

@Repository
@RequiredArgsConstructor
public class ActivityWeatherRepositoryAdapter implements ActivityWeatherRepository {

    private static final TypeReference<List<WeatherHour>> HOURS = new TypeReference<>() {
    };

    private final JdbcTemplate jdbc;
    private final ObjectMapper objectMapper;

    @Override
    public Set<UUID> findActivityIdsWithWeather() {
        return new HashSet<>(jdbc.queryForList("SELECT activity_id FROM activity_weather_history", UUID.class));
    }

    @Override
    public Map<UUID, HourlyWeather> findByActivityIds(Set<UUID> activityIds) {
        Map<UUID, HourlyWeather> result = new HashMap<>();
        if (activityIds == null || activityIds.isEmpty()) {
            return result;
        }
        jdbc.query("SELECT activity_id, hourly::text AS hourly FROM activity_weather_history WHERE activity_id = ANY (?)",
                statement -> statement.setArray(1,
                        statement.getConnection().createArrayOf("uuid", activityIds.toArray())),
                rs -> {
                    result.put(rs.getObject("activity_id", UUID.class), new HourlyWeather(read(rs.getString("hourly"))));
                });
        return result;
    }

    @Override
    public void save(UUID activityId, double latitude, double longitude, HourlyWeather weather, String source) {
        jdbc.update("""
                INSERT INTO activity_weather_history (activity_id, latitude, longitude, hourly, source, fetched_at)
                VALUES (?, ?, ?, CAST(? AS jsonb), ?, NOW())
                ON CONFLICT (activity_id) DO UPDATE SET latitude = EXCLUDED.latitude, longitude = EXCLUDED.longitude,
                    hourly = EXCLUDED.hourly, source = EXCLUDED.source, fetched_at = EXCLUDED.fetched_at
                """, activityId, latitude, longitude, write(weather.hours()), source);
    }

    private List<WeatherHour> read(String json) {
        try {
            return objectMapper.readValue(json, HOURS);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Corrupted weather history JSON", exception);
        }
    }

    private String write(List<WeatherHour> hours) {
        try {
            return objectMapper.writeValueAsString(hours);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Cannot serialize weather history", exception);
        }
    }
}
