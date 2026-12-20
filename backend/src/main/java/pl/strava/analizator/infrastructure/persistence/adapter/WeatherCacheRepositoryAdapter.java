package pl.strava.analizator.infrastructure.persistence.adapter;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.port.WeatherCacheRepository;
import pl.strava.analizator.domain.weather.CachedDay;
import pl.strava.analizator.domain.weather.HourScore;
import pl.strava.analizator.infrastructure.persistence.entity.WeatherCacheEntity;
import pl.strava.analizator.infrastructure.persistence.jpa.WeatherCacheJpaRepository;

@Component
@RequiredArgsConstructor
public class WeatherCacheRepositoryAdapter implements WeatherCacheRepository {

    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(WeatherCacheRepositoryAdapter.class);

    private final WeatherCacheJpaRepository jpa;
    private final ObjectMapper objectMapper;

    @Override
    public List<CachedDay> findFrom(String locationName, LocalDate from) {
        return jpa.findByLocationNameAndForecastDateGreaterThanEqualOrderByForecastDateAsc(locationName, from)
                .stream().map(this::toDomain).filter(java.util.Objects::nonNull).toList();
    }

    @Override
    @Transactional
    public void save(String locationName, double latitude, double longitude, CachedDay day) {
        WeatherCacheEntity entity = jpa
                .findByLocationNameAndForecastDateGreaterThanEqualOrderByForecastDateAsc(locationName, day.date())
                .stream().filter(e -> e.getForecastDate().equals(day.date())).findFirst()
                .orElseGet(() -> WeatherCacheEntity.builder()
                        .locationName(locationName)
                        .latitude(BigDecimal.valueOf(latitude))
                        .longitude(BigDecimal.valueOf(longitude))
                        .forecastDate(day.date())
                        .build());
        entity.setDailyScore((short) day.dailyScore());
        entity.setBestWindowStart(day.bestWindowStart());
        entity.setBestWindowEnd(day.bestWindowEnd());
        entity.setBestWindowScore(day.bestWindowScore() != null ? day.bestWindowScore().shortValue() : null);
        entity.setTempMin(decimal(day.tempMin()));
        entity.setTempMax(decimal(day.tempMax()));
        entity.setPrecipitationSum(decimal(day.precipitationSum()));
        entity.setWindSpeedMax(decimal(day.windSpeedMax()));
        entity.setWeatherCode(day.weatherCode() != null ? day.weatherCode().shortValue() : null);
        entity.setHourlyScores(writeHours(day.hours()));
        entity.setComputedAt(Instant.now());
        jpa.save(entity);
    }

    @Override
    @Transactional
    public void deleteBefore(LocalDate cutoff) {
        jpa.deleteByForecastDateBefore(cutoff);
    }

    /** Null for a row whose hours cannot be read: the day then counts as not cached and is fetched again. */
    private CachedDay toDomain(WeatherCacheEntity e) {
        List<HourScore> hours = readHours(e.getHourlyScores());
        if (hours == null) {
            log.warn("Dropping unreadable weather cache row {} {}", e.getLocationName(), e.getForecastDate());
            return null;
        }
        return new CachedDay(e.getForecastDate(), e.getDailyScore(), e.getBestWindowStart(), e.getBestWindowEnd(),
                e.getBestWindowScore() != null ? e.getBestWindowScore().intValue() : null,
                number(e.getTempMin()), number(e.getTempMax()), number(e.getPrecipitationSum()),
                number(e.getWindSpeedMax()), e.getWeatherCode() != null ? e.getWeatherCode().intValue() : null,
                hours);
    }

    private List<HourScore> readHours(String json) {
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return null;
        }
    }

    private String writeHours(List<HourScore> hours) {
        try {
            return objectMapper.writeValueAsString(hours);
        } catch (JsonProcessingException e) {
            return "[]";
        }
    }

    private static BigDecimal decimal(Double value) {
        return value == null ? null : BigDecimal.valueOf(value);
    }

    private static Double number(BigDecimal value) {
        return value == null ? null : value.doubleValue();
    }
}
