package pl.strava.analizator.infrastructure.persistence.adapter;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.util.List;

import org.junit.jupiter.api.Test;

import com.fasterxml.jackson.databind.ObjectMapper;

import pl.strava.analizator.domain.weather.CachedDay;
import pl.strava.analizator.infrastructure.persistence.entity.WeatherCacheEntity;
import pl.strava.analizator.infrastructure.persistence.jpa.WeatherCacheJpaRepository;

class WeatherCacheRepositoryAdapterTest {

    private final WeatherCacheJpaRepository jpa = mock(WeatherCacheJpaRepository.class);
    private final WeatherCacheRepositoryAdapter adapter = new WeatherCacheRepositoryAdapter(jpa, new ObjectMapper());

    @Test
    void unreadableHoursDropTheCachedDay() {
        LocalDate today = LocalDate.now();
        WeatherCacheEntity broken = WeatherCacheEntity.builder().locationName("K").forecastDate(today)
                .dailyScore((short) 50).hourlyScores("not json").build();
        WeatherCacheEntity ok = WeatherCacheEntity.builder().locationName("K").forecastDate(today.plusDays(1))
                .dailyScore((short) 60).hourlyScores("[]").build();
        when(jpa.findByLocationNameAndForecastDateGreaterThanEqualOrderByForecastDateAsc(any(), any()))
                .thenReturn(List.of(broken, ok));

        List<CachedDay> days = adapter.findFrom("K", today);

        assertThat(days).extracting(CachedDay::date).containsExactly(today.plusDays(1));
    }
}
