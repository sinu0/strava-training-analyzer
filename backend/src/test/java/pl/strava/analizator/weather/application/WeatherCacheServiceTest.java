package pl.strava.analizator.weather.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyDouble;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import pl.strava.analizator.weather.domain.port.WeatherCacheRepository;
import pl.strava.analizator.weather.domain.port.WeatherForecastPort;
import pl.strava.analizator.weather.domain.port.WeatherLocationRepository;
import pl.strava.analizator.weather.domain.CachedDay;
import pl.strava.analizator.weather.domain.DailySummary;
import pl.strava.analizator.weather.domain.WeatherForecast;
import pl.strava.analizator.weather.domain.WeatherLocation;
import pl.strava.analizator.weather.domain.WeatherObservation;

@ExtendWith(MockitoExtension.class)
class WeatherCacheServiceTest {

    @Mock private WeatherForecastPort forecast;
    @Mock private WeatherCacheRepository cache;
    @Mock private WeatherLocationRepository locations;
    @org.mockito.Spy private java.time.Clock clock = java.time.Clock.system(java.time.ZoneId.of("Europe/Warsaw"));
    @InjectMocks private WeatherCacheService service;

    private static final WeatherLocation KRAKOW = new WeatherLocation(null, "Kraków", 50.06, 19.94, true);

    private static WeatherForecast oneDay() {
        List<WeatherObservation> hours = new ArrayList<>();
        for (int i = 0; i < 24; i++) {
            hours.add(new WeatherObservation(16, 8, 0, 1));
        }
        return new WeatherForecast(hours, List.of(new DailySummary(LocalDate.of(2026, 5, 1), 8.0, 19.0, 0.0, 14.0, 1)));
    }

    @Test
    void refreshAllCachesEveryLocationAndReportsSuccess() {
        when(locations.findAllByName()).thenReturn(List.of(KRAKOW));
        when(forecast.fetchForecast(50.06, 19.94, "Europe/Warsaw")).thenReturn(Optional.of(oneDay()));

        service.refreshAll();

        ArgumentCaptor<CachedDay> day = ArgumentCaptor.forClass(CachedDay.class);
        verify(cache).save(eq("Kraków"), eq(50.06), eq(19.94), day.capture());
        assertThat(day.getValue().hours()).hasSize(24);
        assertThat(day.getValue().dailyScore()).isEqualTo(100);
        assertThat(day.getValue().bestWindowStart()).isEqualTo("06:00");
        assertThat(day.getValue().tempMax()).isEqualTo(19.0);
        assertThat(service.getLastJobStatus().status()).isEqualTo("success");
        assertThat(service.getLastJobStatus().locationsProcessed()).isEqualTo(1);
    }

    @Test
    void unavailableForecastCountsAsFailureAndCachesNothing() {
        when(locations.findAllByName()).thenReturn(List.of(KRAKOW));
        when(forecast.fetchForecast(anyDouble(), anyDouble(), any())).thenReturn(Optional.empty());

        service.refreshAll();

        verify(cache, never()).save(any(), anyDouble(), anyDouble(), any());
        assertThat(service.getLastJobStatus().status()).isEqualTo("partial_failure");
        assertThat(service.getLastJobStatus().locationsFailed()).isEqualTo(1);
        assertThat(service.getLastJobStatus().errorMessage()).startsWith("Kraków:");
    }

    @Test
    void refreshLocationThrowsWhenForecastIsUnavailable() {
        when(locations.findByName("Kraków")).thenReturn(Optional.of(KRAKOW));
        when(forecast.fetchForecast(anyDouble(), anyDouble(), any())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.refreshLocation("Kraków")).isInstanceOf(IllegalStateException.class);
    }
}
