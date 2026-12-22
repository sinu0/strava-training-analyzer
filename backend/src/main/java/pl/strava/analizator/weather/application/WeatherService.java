package pl.strava.analizator.weather.application;

import java.time.Clock;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.NotFoundException;
import pl.strava.analizator.domain.i18n.Lang;
import pl.strava.analizator.weather.application.dto.WeatherDto;
import pl.strava.analizator.weather.application.dto.WeatherGradientDto;
import pl.strava.analizator.weather.application.dto.WeatherLocationDto;
import pl.strava.analizator.weather.domain.port.WeatherCacheRepository;
import pl.strava.analizator.weather.domain.port.WeatherForecastPort;
import pl.strava.analizator.weather.domain.port.WeatherLocationRepository;
import pl.strava.analizator.weather.domain.CachedDay;
import pl.strava.analizator.weather.domain.DailySummary;
import pl.strava.analizator.weather.domain.DayScore;
import pl.strava.analizator.weather.domain.HourScore;
import pl.strava.analizator.weather.domain.OutdoorScore;
import pl.strava.analizator.weather.domain.SunTimes;
import pl.strava.analizator.weather.domain.WeatherCodes;
import pl.strava.analizator.weather.domain.WeatherForecast;
import pl.strava.analizator.weather.domain.WeatherLocation;
import pl.strava.analizator.weather.domain.WeatherObservation;

/** Weather for the UI: live current conditions, the cached or live gradient, and the saved locations. */
@Service
@RequiredArgsConstructor
public class WeatherService {

    private final WeatherForecastPort forecast;
    private final Clock clock;
    private final WeatherCacheRepository cache;
    private final WeatherLocationRepository locations;

    /** Live conditions; every number is null (with a warning) when the provider is unavailable. */
    public WeatherDto getCurrentWeather(double latitude, double longitude) {
        return forecast.fetchCurrent(latitude, longitude).map(WeatherService::toDto).orElseGet(WeatherDto::unavailable);
    }

    /** Cached gradient of a saved location plus live current conditions. */
    public WeatherGradientDto getWeatherGradient(String locationName) {
        WeatherLocation location = locations.findByName(locationName)
                .orElseThrow(() -> new NotFoundException("Unknown location: " + locationName));
        WeatherDto current = getCurrentWeather(location.latitude(), location.longitude());
        List<CachedDay> cached = cache.findFrom(locationName, LocalDate.now(clock));
        Map<LocalDate, SunTimes> sun = forecast.fetchSunTimes(location.latitude(), location.longitude());
        LocalDate today = LocalDate.now(clock);
        List<WeatherGradientDto.GradientDay> days = cached.stream()
                .map(day -> {
                    // the cached window was picked at refresh time: today's must not lie in hours already gone
                    DayScore window = day.date().equals(today) ? DayScore.of(day.hours(), java.time.LocalTime.now(clock).getHour()) : null;
                    return toDto(day.date(), day.dailyScore(),
                            window != null ? window.bestWindowStart() : day.bestWindowStart(),
                            window != null ? window.bestWindowEnd() : day.bestWindowEnd(),
                            window != null ? (window.bestWindowScore() > 0 ? window.bestWindowScore() : null) : day.bestWindowScore(),
                            day.tempMin(), day.tempMax(),
                            day.precipitationSum(), day.windSpeedMax(), day.weatherCode(), withSun(day.hours(), sun.get(day.date())));
                })
                .toList();
        return WeatherGradientDto.builder().locationName(locationName).current(current).days(days).build();
    }

    /** Live gradient for arbitrary coordinates (nothing cached). */
    public WeatherGradientDto getWeatherPointGradient(double latitude, double longitude, String label) {
        String name = label != null && !label.isBlank() ? label : String.format("%.4f, %.4f", latitude, longitude);
        WeatherDto current = getCurrentWeather(latitude, longitude);
        WeatherForecast live = forecast.fetchForecast(latitude, longitude, "auto").orElse(null);
        if (live == null) {
            return WeatherGradientDto.builder().locationName(name).current(current).days(List.of()).build();
        }
        Map<LocalDate, SunTimes> sun = forecast.fetchSunTimes(latitude, longitude);
        List<WeatherGradientDto.GradientDay> days = new java.util.ArrayList<>();
        for (int i = 0; i < live.days().size(); i++) {
            DailySummary day = live.days().get(i);
            List<HourScore> hours = live.scoredHours(i);
            DayScore score = DayScore.of(hours, day.date().equals(LocalDate.now(clock)) ? java.time.LocalTime.now(clock).getHour() : 0);
            days.add(toDto(day.date(), score.daily(), score.bestWindowStart(), score.bestWindowEnd(),
                    score.bestWindowScore() > 0 ? score.bestWindowScore() : null, day.tempMin(), day.tempMax(), day.precipitationSum(), day.windSpeedMax(),
                    day.weatherCode(), withSun(hours, sun.get(day.date()))));
        }
        return WeatherGradientDto.builder().locationName(name).current(current).days(days).build();
    }

    public List<WeatherLocationDto> getAllLocations() {
        return locations.findAllByName().stream().map(WeatherService::toDto).toList();
    }

    public WeatherLocationDto getActiveLocation() {
        return locations.findActive().map(WeatherService::toDto).orElse(null);
    }

    @Transactional
    public WeatherLocationDto addLocation(String name, double latitude, double longitude) {
        if (locations.findByName(name).isPresent()) {
            throw new IllegalArgumentException(Lang.of("To miejsce już jest na liście: " + name,
                    "Location already exists: " + name));
        }
        boolean first = locations.findAllByName().isEmpty(); // the first location becomes active
        return toDto(locations.save(new WeatherLocation(null, name, latitude, longitude, first)));
    }

    @Transactional
    public void deleteLocation(String name) {
        locations.findByName(name).ifPresent(location -> {
            locations.delete(name);
            cache.deleteLocation(name); // a location re-added under this name elsewhere must not get this forecast
            if (location.active()) { // hand over to the first remaining one
                locations.findAllByName().stream().findFirst()
                        .ifPresent(next -> locations.activateOnly(next.name()));
            }
        });
    }

    @Transactional
    public WeatherLocationDto setActiveLocation(String name) {
        WeatherLocation location = locations.findByName(name)
                .orElseThrow(() -> new NotFoundException("Unknown location: " + name));
        locations.activateOnly(name);
        return toDto(new WeatherLocation(location.id(), location.name(), location.latitude(), location.longitude(), true));
    }

    private static List<HourScore> withSun(List<HourScore> hours, SunTimes sun) {
        return sun == null ? hours : hours.stream().map(hour -> hour.withSunTimes(sun)).toList();
    }

    private static WeatherDto toDto(WeatherObservation observation) {
        OutdoorScore score = OutdoorScore.of(observation);
        return WeatherDto.builder()
                .temperature(observation.temperature())
                .windSpeed(observation.windSpeed())
                .precipitation(observation.precipitation())
                .weatherCode(observation.weatherCode())
                .weatherDescription(WeatherCodes.describe(observation.weatherCode()))
                .outdoorScore(score.value())
                .warnings(score.warnings())
                .build();
    }

    private static WeatherGradientDto.GradientDay toDto(LocalDate date, int dailyScore, String bestStart,
            String bestEnd, Integer bestScore, Double tempMin, Double tempMax, Double precipitationSum,
            Double windSpeedMax, Integer weatherCode, List<HourScore> hours) {
        return WeatherGradientDto.GradientDay.builder()
                .date(date.toString())
                .dailyScore(dailyScore)
                .bestWindowStart(bestStart)
                .bestWindowEnd(bestEnd)
                .bestWindowScore(bestScore)
                .tempMin(tempMin)
                .tempMax(tempMax)
                .precipitationSum(precipitationSum)
                .windSpeedMax(windSpeedMax)
                .weatherCode(weatherCode)
                .weatherDescription(weatherCode == null ? null : WeatherCodes.describe(weatherCode))
                .hourlyScores(hours.stream().map(WeatherService::toDto).toList())
                .build();
    }

    private static WeatherGradientDto.HourScore toDto(HourScore hour) {
        return WeatherGradientDto.HourScore.builder()
                .hour(hour.hour()).score(hour.score()).temperature(hour.temperature()).windSpeed(hour.windSpeed())
                .precipitation(hour.precipitation()).weatherCode(hour.weatherCode())
                .sunrise(hour.sunrise()).sunset(hour.sunset()).build();
    }

    private static WeatherLocationDto toDto(WeatherLocation location) {
        return WeatherLocationDto.builder()
                .id(location.id().toString()).name(location.name()).latitude(location.latitude())
                .longitude(location.longitude()).active(location.active()).build();
    }
}
