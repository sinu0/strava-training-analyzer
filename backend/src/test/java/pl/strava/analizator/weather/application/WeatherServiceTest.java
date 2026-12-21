package pl.strava.analizator.weather.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyDouble;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import pl.strava.analizator.weather.application.dto.WeatherDto;
import pl.strava.analizator.weather.application.dto.WeatherGradientDto;
import pl.strava.analizator.weather.domain.port.WeatherCacheRepository;
import pl.strava.analizator.weather.domain.port.WeatherForecastPort;
import pl.strava.analizator.weather.domain.port.WeatherLocationRepository;
import pl.strava.analizator.weather.domain.CachedDay;
import pl.strava.analizator.weather.domain.DailySummary;
import pl.strava.analizator.weather.domain.HourScore;
import pl.strava.analizator.weather.domain.SunTimes;
import pl.strava.analizator.weather.domain.WeatherForecast;
import pl.strava.analizator.weather.domain.WeatherLocation;
import pl.strava.analizator.weather.domain.WeatherObservation;

@ExtendWith(MockitoExtension.class)
class WeatherServiceTest {

    @Mock private WeatherForecastPort forecast;
    @Mock private WeatherCacheRepository cache;
    @Mock private WeatherLocationRepository locations;
    @org.mockito.Spy private java.time.Clock clock = java.time.Clock.fixed(java.time.Instant.parse("2026-06-15T08:00:00Z"), java.time.ZoneId.of("Europe/Warsaw"));
    @InjectMocks private WeatherService service;

    private static final WeatherObservation PLEASANT = new WeatherObservation(18.2, 16.0, 0.0, 1);

    @Test
    void currentWeatherIsScoredFromTheObservation() {
        when(forecast.fetchCurrent(50.0, 19.0)).thenReturn(Optional.of(PLEASANT));

        WeatherDto dto = service.getCurrentWeather(50.0, 19.0);

        assertThat(dto.getTemperature()).isEqualTo(18.2);
        assertThat(dto.getWeatherDescription()).isEqualTo("Przeważnie bezchmurnie");
        assertThat(dto.getOutdoorScore()).isEqualTo(92);
        assertThat(dto.getWarnings()).containsExactly("Umiarkowany wiatr (16 km/h)");
    }

    @Test
    void failedFetchReturnsNoNumbersInsteadOfZeroAndFifty() {
        when(forecast.fetchCurrent(anyDouble(), anyDouble())).thenReturn(Optional.empty());

        WeatherDto dto = service.getCurrentWeather(50.0, 19.0);

        assertThat(dto.getTemperature()).isNull();
        assertThat(dto.getWindSpeed()).isNull();
        assertThat(dto.getPrecipitation()).isNull();
        assertThat(dto.getWeatherCode()).isNull();
        assertThat(dto.getOutdoorScore()).isNull();
        assertThat(dto.getWeatherDescription()).isEqualTo("Brak danych pogodowych");
        assertThat(dto.getWarnings()).containsExactly("Nie udało się pobrać danych pogodowych");
    }

    @Test
    void cachedDayWithoutBestWindowScoreStaysUnknown() {
        LocalDate today = LocalDate.now(clock);
        when(locations.findByName("Kraków")).thenReturn(Optional.of(
                new WeatherLocation(UUID.randomUUID(), "Kraków", 50.0614, 19.9366, true)));
        when(forecast.fetchCurrent(50.0614, 19.9366)).thenReturn(Optional.of(PLEASANT));
        when(forecast.fetchSunTimes(50.0614, 19.9366)).thenReturn(Map.of());
        when(cache.findFrom("Kraków", today)).thenReturn(List.of(new CachedDay(today, 40, null, null, null,
                null, null, null, null, null, List.of())));

        WeatherGradientDto gradient = service.getWeatherGradient("Kraków");

        assertThat(gradient.getDays().getFirst().getBestWindowScore()).isNull();
    }

    @Test
    void gradientEnrichesCachedHoursWithSunTimes() {
        LocalDate today = LocalDate.now(clock);
        when(locations.findByName("Kraków")).thenReturn(Optional.of(
                new WeatherLocation(UUID.randomUUID(), "Kraków", 50.0614, 19.9366, true)));
        when(forecast.fetchCurrent(50.0614, 19.9366)).thenReturn(Optional.of(PLEASANT));
        when(forecast.fetchSunTimes(50.0614, 19.9366)).thenReturn(
                Map.of(today, new SunTimes(LocalTime.of(6, 12), LocalTime.of(19, 41))));
        when(cache.findFrom("Kraków", today)).thenReturn(List.of(new CachedDay(today, 82, "09:00", "11:00", 88,
                10.0, 19.0, 0.0, 20.0, 1,
                List.of(new HourScore("09:00", 88, 16.0, 12.0, 0.0, 1, null, null)))));

        WeatherGradientDto gradient = service.getWeatherGradient("Kraków");

        assertThat(gradient.getDays()).singleElement().satisfies(day -> {
            assertThat(day.getDailyScore()).isEqualTo(82);
            assertThat(day.getHourlyScores()).singleElement().satisfies(hour -> {
                assertThat(hour.getSunrise()).isEqualTo("06:12");
                assertThat(hour.getSunset()).isEqualTo("19:41");
            });
        });
    }

    @Test
    void gradientKeepsMissingCachedValuesNull() {
        LocalDate today = LocalDate.now(clock);
        when(locations.findByName("Kraków")).thenReturn(Optional.of(
                new WeatherLocation(UUID.randomUUID(), "Kraków", 50.0, 19.0, true)));
        when(forecast.fetchCurrent(anyDouble(), anyDouble())).thenReturn(Optional.empty());
        when(forecast.fetchSunTimes(anyDouble(), anyDouble())).thenReturn(Map.of());
        when(cache.findFrom("Kraków", today)).thenReturn(List.of(
                new CachedDay(today, 50, null, null, null, null, null, null, null, null, List.of())));

        WeatherGradientDto gradient = service.getWeatherGradient("Kraków");

        assertThat(gradient.getCurrent().getTemperature()).isNull();
        assertThat(gradient.getDays()).singleElement().satisfies(day -> {
            assertThat(day.getTempMax()).isNull();
            assertThat(day.getWeatherCode()).isNull();
            assertThat(day.getWeatherDescription()).isNull();
        });
    }

    @Test
    void pointGradientScoresTheLiveForecast() {
        LocalDate today = LocalDate.now(clock);
        List<WeatherObservation> hours = new ArrayList<>();
        for (int hour = 0; hour < 24; hour++) {
            hours.add(new WeatherObservation(15 + hour % 4, 8, 0, 1));
        }
        when(forecast.fetchCurrent(50.0614, 19.9366)).thenReturn(Optional.of(PLEASANT));
        when(forecast.fetchForecast(50.0614, 19.9366, "auto")).thenReturn(Optional.of(new WeatherForecast(hours,
                List.of(new DailySummary(today, 6.0, 20.0, 0.0, 14.0, 1)))));
        when(forecast.fetchSunTimes(50.0614, 19.9366)).thenReturn(
                Map.of(today, new SunTimes(LocalTime.of(6, 5), LocalTime.of(19, 48))));

        WeatherGradientDto gradient = service.getWeatherPointGradient(50.0614, 19.9366, "Kliknięty punkt");

        assertThat(gradient.getLocationName()).isEqualTo("Kliknięty punkt");
        assertThat(gradient.getCurrent().getTemperature()).isEqualTo(18.2);
        assertThat(gradient.getDays()).singleElement().satisfies(day -> {
            assertThat(day.getTempMin()).isEqualTo(6.0);
            assertThat(day.getBestWindowStart()).isNotBlank();
            assertThat(day.getBestWindowScore()).isPositive();
            assertThat(day.getHourlyScores()).hasSize(24);
            assertThat(day.getHourlyScores()).allSatisfy(hour -> assertThat(hour.getSunrise()).isEqualTo("06:05"));
        });
    }

    @Test
    void pointGradientWithoutForecastHasNoDaysAndNoFabricatedCurrent() {
        when(forecast.fetchCurrent(anyDouble(), anyDouble())).thenReturn(Optional.empty());
        when(forecast.fetchForecast(anyDouble(), anyDouble(), org.mockito.ArgumentMatchers.eq("auto")))
                .thenReturn(Optional.empty());

        WeatherGradientDto gradient = service.getWeatherPointGradient(50.0, 19.0, null);

        assertThat(gradient.getLocationName()).isEqualTo(String.format("%.4f, %.4f", 50.0, 19.0));
        assertThat(gradient.getDays()).isEmpty();
        assertThat(gradient.getCurrent().getTemperature()).isNull();
        assertThat(gradient.getCurrent().getOutdoorScore()).isNull();
    }

    @Test
    void deletingALocationDropsItsCachedForecast() {
        org.mockito.Mockito.when(locations.findByName("Dom")).thenReturn(java.util.Optional.of(
                new pl.strava.analizator.weather.domain.WeatherLocation(null, "Dom", 50.0, 19.0, false)));

        service.deleteLocation("Dom");

        org.mockito.Mockito.verify(cache).deleteLocation("Dom");
    }
}
