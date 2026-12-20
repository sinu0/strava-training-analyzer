package pl.strava.analizator.weather.adapters.openmeteo;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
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

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

import pl.strava.analizator.weather.domain.port.WeatherForecastPort;
import pl.strava.analizator.weather.domain.DailySummary;
import pl.strava.analizator.weather.domain.SunTimes;
import pl.strava.analizator.weather.domain.WeatherForecast;
import pl.strava.analizator.weather.domain.WeatherObservation;

/** Live forecast from the free Open-Meteo API (no key). Any failure is logged and reported as "no data". */
@Component
public class OpenMeteoForecastAdapter implements WeatherForecastPort {

    private static final Logger log = LoggerFactory.getLogger(OpenMeteoForecastAdapter.class);
    private static final String HOURLY = "temperature_2m,wind_speed_10m,precipitation,weather_code";

    private final RestTemplate restTemplate;
    private final String baseUrl;

    public OpenMeteoForecastAdapter(RestTemplate restTemplate,
                                    @Value("${weather.forecast.base-url:https://api.open-meteo.com/v1/forecast}") String baseUrl) {
        this.restTemplate = restTemplate;
        this.baseUrl = baseUrl;
    }

    @Override
    public Optional<WeatherObservation> fetchCurrent(double latitude, double longitude) {
        try {
            Response response = get(base(latitude, longitude).queryParam("current", HOURLY).build().toUriString());
            Current c = response == null ? null : response.current();
            if (c == null || c.temperature() == null || c.wind() == null || c.precipitation() == null
                    || c.code() == null) {
                return Optional.empty();
            }
            return Optional.of(new WeatherObservation(c.temperature(), c.wind(), c.precipitation(), c.code()));
        } catch (RestClientException exception) {
            log.warn("Current weather unavailable for {},{}: {}", latitude, longitude, exception.getMessage());
            return Optional.empty();
        }
    }

    @Override
    public Optional<WeatherForecast> fetchForecast(double latitude, double longitude, String timezone) {
        try {
            Response response = get(base(latitude, longitude)
                    .queryParam("hourly", HOURLY)
                    .queryParam("daily", "temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max,weather_code")
                    .queryParam("forecast_days", 8)
                    .queryParam("timezone", timezone).build().toUriString());
            return response == null ? Optional.empty() : toForecast(response);
        } catch (RestClientException | java.time.format.DateTimeParseException exception) {
            log.warn("Weather forecast unavailable for {},{}: {}", latitude, longitude, exception.getMessage());
            return Optional.empty();
        }
    }

    @Override
    public Map<LocalDate, SunTimes> fetchSunTimes(double latitude, double longitude) {
        try {
            Response response = get(base(latitude, longitude).queryParam("daily", "sunrise,sunset")
                    .queryParam("forecast_days", 8).queryParam("timezone", "auto").build().toUriString());
            Daily daily = response == null ? null : response.daily();
            if (daily == null || daily.time() == null || daily.sunrise() == null || daily.sunset() == null) {
                return Map.of();
            }
            int size = Math.min(daily.time().size(), Math.min(daily.sunrise().size(), daily.sunset().size()));
            Map<LocalDate, SunTimes> result = new HashMap<>();
            for (int i = 0; i < size; i++) {
                result.put(LocalDate.parse(daily.time().get(i)), new SunTimes(
                        LocalDateTime.parse(daily.sunrise().get(i)).toLocalTime(),
                        LocalDateTime.parse(daily.sunset().get(i)).toLocalTime()));
            }
            return result;
        } catch (RestClientException | java.time.format.DateTimeParseException exception) {
            log.warn("Sunrise/sunset unavailable for {},{}: {}", latitude, longitude, exception.getMessage());
            return Map.of();
        }
    }

    private UriComponentsBuilder base(double latitude, double longitude) {
        return UriComponentsBuilder.fromUriString(baseUrl).queryParam("latitude", latitude)
                .queryParam("longitude", longitude);
    }

    private Response get(String uri) {
        return restTemplate.getForObject(uri, Response.class);
    }

    private static Optional<WeatherForecast> toForecast(Response response) {
        Hourly h = response.hourly();
        Daily d = response.daily();
        if (h == null || d == null || h.time() == null || d.time() == null || h.temperature() == null
                || h.wind() == null || h.precipitation() == null || h.code() == null) {
            return Optional.empty();
        }
        int hours = h.time().size();
        if (h.temperature().size() < hours || h.wind().size() < hours || h.precipitation().size() < hours
                || h.code().size() < hours) {
            return Optional.empty();
        }
        List<WeatherObservation> hourly = new ArrayList<>();
        for (int i = 0; i < hours; i++) {
            Double t = h.temperature().get(i);
            Double w = h.wind().get(i);
            Double p = h.precipitation().get(i);
            Integer c = h.code().get(i);
            if (t == null || w == null || p == null || c == null) {
                return Optional.empty(); // a hole would shift the 24-per-day indexing
            }
            hourly.add(new WeatherObservation(t, w, p, c));
        }
        List<DailySummary> days = new ArrayList<>();
        for (int i = 0; i < d.time().size(); i++) {
            days.add(new DailySummary(LocalDate.parse(d.time().get(i)), at(d.min(), i), at(d.max(), i),
                    at(d.precipitationSum(), i), at(d.windMax(), i), at(d.code(), i)));
        }
        return Optional.of(new WeatherForecast(hourly, days));
    }

    private static <T> T at(List<T> values, int index) {
        return values != null && index < values.size() ? values.get(index) : null;
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record Response(Current current, Hourly hourly, Daily daily) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    record Current(@JsonProperty("temperature_2m") Double temperature, @JsonProperty("wind_speed_10m") Double wind,
                   Double precipitation, @JsonProperty("weather_code") Integer code) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    record Hourly(List<String> time, @JsonProperty("temperature_2m") List<Double> temperature,
                  @JsonProperty("wind_speed_10m") List<Double> wind, List<Double> precipitation,
                  @JsonProperty("weather_code") List<Integer> code) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    record Daily(List<String> time, @JsonProperty("temperature_2m_max") List<Double> max,
                 @JsonProperty("temperature_2m_min") List<Double> min,
                 @JsonProperty("precipitation_sum") List<Double> precipitationSum,
                 @JsonProperty("wind_speed_10m_max") List<Double> windMax,
                 @JsonProperty("weather_code") List<Integer> code, List<String> sunrise, List<String> sunset) {}
}
