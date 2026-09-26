package pl.strava.analizator.domain.form;

import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

public record HourlyWeather(List<WeatherHour> hours) {

    private static final Duration MAX_DISTANCE = Duration.ofMinutes(90);

    public HourlyWeather {
        hours = hours == null ? List.of() : List.copyOf(hours);
    }

    /** The hour closest to {@code instant}, if one lies within 90 minutes. */
    public Optional<WeatherHour> at(Instant instant) {
        if (instant == null) {
            return Optional.empty();
        }
        return hours.stream()
                .filter(hour -> hour.time() != null)
                .min(Comparator.comparing(hour -> Duration.between(hour.time(), instant).abs()))
                .filter(hour -> Duration.between(hour.time(), instant).abs().compareTo(MAX_DISTANCE) <= 0);
    }
}
