package pl.strava.analizator.weather.adapters.openmeteo;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.equalTo;
import static com.github.tomakehurst.wiremock.client.WireMock.get;
import static com.github.tomakehurst.wiremock.client.WireMock.urlPathEqualTo;
import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestTemplate;

import com.github.tomakehurst.wiremock.WireMockServer;
import com.github.tomakehurst.wiremock.core.WireMockConfiguration;

class OpenMeteoForecastAdapterTest {

    private WireMockServer wireMock;
    private OpenMeteoForecastAdapter adapter;

    @BeforeEach
    void setUp() {
        wireMock = new WireMockServer(WireMockConfiguration.wireMockConfig().dynamicPort());
        wireMock.start();
        adapter = new OpenMeteoForecastAdapter(new RestTemplate(), "http://localhost:" + wireMock.port() + "/v1/forecast");
    }

    @AfterEach
    void tearDown() {
        wireMock.stop();
    }

    private void stub(String body) {
        wireMock.stubFor(get(urlPathEqualTo("/v1/forecast")).willReturn(
                aResponse().withHeader("Content-Type", "application/json").withBody(body)));
    }

    @Test
    void parsesCurrentConditionsIgnoringUnknownFields() {
        stub("""
                {"latitude":50.0,"current":{"time":"2026-05-01T10:00","temperature_2m":18.2,"wind_speed_10m":16.0,
                "precipitation":0.0,"weather_code":1}}""");

        var current = adapter.fetchCurrent(50.06, 19.94);

        assertThat(current).hasValueSatisfying(c -> {
            assertThat(c.temperature()).isEqualTo(18.2);
            assertThat(c.windSpeed()).isEqualTo(16.0);
            assertThat(c.weatherCode()).isEqualTo(1);
        });
        wireMock.verify(com.github.tomakehurst.wiremock.client.WireMock.getRequestedFor(urlPathEqualTo("/v1/forecast"))
                .withQueryParam("current", equalTo("temperature_2m,wind_speed_10m,precipitation,weather_code")));
    }

    @Test
    void currentWithAMissingFieldIsNoData() {
        stub("{\"current\":{\"temperature_2m\":18.2}}");

        assertThat(adapter.fetchCurrent(50.06, 19.94)).isEmpty();
    }

    @Test
    void serverErrorIsNoData() {
        wireMock.stubFor(get(urlPathEqualTo("/v1/forecast")).willReturn(aResponse().withStatus(503)));

        assertThat(adapter.fetchCurrent(50.06, 19.94)).isEmpty();
        assertThat(adapter.fetchForecast(50.06, 19.94, "auto")).isEmpty();
        assertThat(adapter.fetchSunTimes(50.06, 19.94)).isEmpty();
    }

    @Test
    void parsesHourlyAndDailyForecast() {
        String hours = IntStream.range(0, 24).mapToObj(i -> "\"2026-05-01T%02d:00\"".formatted(i))
                .collect(Collectors.joining(","));
        String ones = IntStream.range(0, 24).mapToObj(i -> "1").collect(Collectors.joining(","));
        stub("""
                {"hourly":{"time":[%s],"temperature_2m":[%s],"wind_speed_10m":[%s],"precipitation":[%s],"weather_code":[%s]},
                 "daily":{"time":["2026-05-01"],"temperature_2m_max":[20.0],"temperature_2m_min":[6.0],
                 "precipitation_sum":[0.0],"wind_speed_10m_max":[14.0],"weather_code":[1]}}"""
                .formatted(hours, ones, ones, ones, ones));

        var forecast = adapter.fetchForecast(50.06, 19.94, "Europe/Warsaw");

        assertThat(forecast).hasValueSatisfying(f -> {
            assertThat(f.hourly()).hasSize(24);
            assertThat(f.days()).singleElement().satisfies(day -> {
                assertThat(day.date()).isEqualTo(LocalDate.of(2026, 5, 1));
                assertThat(day.tempMin()).isEqualTo(6.0);
                assertThat(day.tempMax()).isEqualTo(20.0);
            });
        });
        wireMock.verify(com.github.tomakehurst.wiremock.client.WireMock.getRequestedFor(urlPathEqualTo("/v1/forecast"))
                .withQueryParam("timezone", equalTo("Europe/Warsaw")).withQueryParam("forecast_days", equalTo("8")));
    }

    @Test
    void forecastWithANullHourIsNoData() {
        stub("""
                {"hourly":{"time":["2026-05-01T00:00"],"temperature_2m":[null],"wind_speed_10m":[1],
                "precipitation":[0],"weather_code":[1]},"daily":{"time":["2026-05-01"]}}""");

        assertThat(adapter.fetchForecast(50.06, 19.94, "auto")).isEmpty();
    }

    @Test
    void parsesSunTimes() {
        stub("""
                {"daily":{"time":["2026-05-01"],"sunrise":["2026-05-01T05:12"],"sunset":["2026-05-01T19:41"]}}""");

        var sun = adapter.fetchSunTimes(50.06, 19.94);

        assertThat(sun.get(LocalDate.of(2026, 5, 1))).satisfies(s -> {
            assertThat(s.sunrise()).isEqualTo(LocalTime.of(5, 12));
            assertThat(s.sunset()).isEqualTo(LocalTime.of(19, 41));
        });
    }
}
