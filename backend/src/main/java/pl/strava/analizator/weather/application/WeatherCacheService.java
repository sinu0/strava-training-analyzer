package pl.strava.analizator.weather.application;

import java.time.Instant;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import pl.strava.analizator.weather.domain.port.WeatherCacheRepository;
import pl.strava.analizator.weather.domain.port.WeatherForecastPort;
import pl.strava.analizator.weather.domain.port.WeatherLocationRepository;
import pl.strava.analizator.weather.domain.CachedDay;
import pl.strava.analizator.weather.domain.DailySummary;
import pl.strava.analizator.weather.domain.DayScore;
import pl.strava.analizator.weather.domain.HourScore;
import pl.strava.analizator.weather.domain.WeatherForecast;
import pl.strava.analizator.weather.domain.WeatherLocation;

/**
 * Keeps the per-location forecast cache fresh. Deliberately not transactional: the HTTP fetch must not hold a
 * database transaction, each repository call commits on its own.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class WeatherCacheService {

    private static final String SCHEDULER_TIMEZONE = "Europe/Warsaw";

    private final WeatherForecastPort forecast;
    private final Clock clock;
    private final WeatherCacheRepository cache;
    private final WeatherLocationRepository locations;

    private volatile JobStatus lastJobStatus = new JobStatus("idle", null, 0, 0, null);

    public record JobStatus(String status, Instant lastRunAt, int locationsProcessed, int locationsFailed,
                            String errorMessage) {}

    public JobStatus getLastJobStatus() {
        return lastJobStatus;
    }

    /** Refreshes every saved location and records the outcome in {@link #getLastJobStatus()}. */
    public void refreshAll() {
        List<WeatherLocation> all = locations.findAllByName();
        log.info("Starting weather cache refresh for {} user locations", all.size());
        lastJobStatus = new JobStatus("in_progress", Instant.now(), 0, 0, null);
        cache.deleteBefore(LocalDate.now(clock).minusDays(2));

        int processed = 0;
        int failed = 0;
        String lastError = null;
        for (WeatherLocation location : all) {
            try {
                refresh(location);
                processed++;
            } catch (Exception e) {
                log.warn("Failed to process weather for {}: {}", location.name(), e.getMessage());
                failed++;
                lastError = location.name() + ": " + e.getMessage();
            }
        }
        lastJobStatus = failed == 0
                ? new JobStatus("success", Instant.now(), processed, 0, null)
                : new JobStatus("partial_failure", Instant.now(), processed, failed, lastError);
        log.info("Weather cache refresh completed: {} processed, {} failed", processed, failed);
    }

    /** On-demand refresh of one saved location; throws when the forecast cannot be fetched. */
    public void refreshLocation(String locationName) {
        locations.findByName(locationName).ifPresent(this::refresh);
    }

    private void refresh(WeatherLocation location) {
        WeatherForecast fetched = forecast.fetchForecast(location.latitude(), location.longitude(), SCHEDULER_TIMEZONE)
                .orElseThrow(() -> new IllegalStateException("weather forecast unavailable"));
        for (int i = 0; i < fetched.days().size(); i++) {
            DailySummary day = fetched.days().get(i);
            List<HourScore> hours = fetched.scoredHours(i);
            DayScore score = DayScore.of(hours);
            cache.save(location.name(), location.latitude(), location.longitude(), new CachedDay(day.date(),
                    score.daily(), score.bestWindowStart(), score.bestWindowEnd(),
                    score.bestWindowScore() > 0 ? score.bestWindowScore() : null, day.tempMin(), day.tempMax(),
                    day.precipitationSum(), day.windSpeedMax(), day.weatherCode(), hours));
        }
        log.info("Cached {} days of weather for {}", fetched.days().size(), location.name());
    }
}
