package pl.strava.analizator.weather.adapters.openmeteo;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import pl.strava.analizator.domain.form.HourlyWeather;
import pl.strava.analizator.domain.form.WeatherHour;
import pl.strava.analizator.domain.port.HistoricalWeatherPort;

/** Historical hourly weather from the free Open-Meteo archive API (no key). */
@Component
public class OpenMeteoArchiveAdapter implements HistoricalWeatherPort {

    private static final Logger log = LoggerFactory.getLogger(OpenMeteoArchiveAdapter.class);

    private final RestTemplate restTemplate;
    private final String baseUrl;

    public OpenMeteoArchiveAdapter(RestTemplate restTemplate,
                                   @Value("${weather.archive.base-url:https://archive-api.open-meteo.com/v1/archive}") String baseUrl) {
        this.restTemplate = restTemplate;
        this.baseUrl = baseUrl;
    }

    @Override
    public String source() {
        return "open-meteo-archive";
    }

    @Override
    public Optional<HourlyWeather> fetchHourly(double latitude, double longitude, LocalDate from, LocalDate to) {
        String uri = UriComponentsBuilder.fromUriString(baseUrl)
                .queryParam("latitude", latitude)
                .queryParam("longitude", longitude)
                .queryParam("start_date", from)
                .queryParam("end_date", to)
                .queryParam("hourly", "temperature_2m,wind_speed_10m,wind_direction_10m")
                .queryParam("wind_speed_unit", "ms")
                .queryParam("timeformat", "unixtime")
                .queryParam("timezone", "GMT")
                .build().toUriString();
        try {
            Map<?, ?> response = restTemplate.getForObject(uri, Map.class);
            return parse(response);
        } catch (RestClientException exception) {
            log.warn("Historical weather unavailable for {},{} {}..{}: {}", latitude, longitude, from, to,
                    exception.getMessage());
            return Optional.empty();
        }
    }

    private static Optional<HourlyWeather> parse(Map<?, ?> response) {
        if (response == null || !(response.get("hourly") instanceof Map<?, ?> hourly)) {
            return Optional.empty();
        }
        List<?> times = list(hourly.get("time"));
        List<?> temperatures = list(hourly.get("temperature_2m"));
        List<?> windSpeeds = list(hourly.get("wind_speed_10m"));
        List<?> windDirections = list(hourly.get("wind_direction_10m"));
        List<WeatherHour> hours = new ArrayList<>();
        boolean anyWind = false;
        for (int i = 0; i < times.size(); i++) {
            Double epoch = number(times, i);
            if (epoch == null) {
                continue;
            }
            Double windSpeed = number(windSpeeds, i);
            anyWind |= windSpeed != null;
            hours.add(new WeatherHour(Instant.ofEpochSecond(epoch.longValue()), number(temperatures, i), windSpeed,
                    number(windDirections, i)));
        }
        return anyWind ? Optional.of(new HourlyWeather(hours)) : Optional.empty();
    }

    private static List<?> list(Object value) {
        return value instanceof List<?> list ? list : List.of();
    }

    private static Double number(List<?> values, int index) {
        return index < values.size() && values.get(index) instanceof Number number ? number.doubleValue() : null;
    }
}
