package pl.strava.analizator.weather.adapters.openmeteo;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.equalTo;
import static com.github.tomakehurst.wiremock.client.WireMock.get;
import static com.github.tomakehurst.wiremock.client.WireMock.urlPathEqualTo;
import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.LocalDate;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestTemplate;

import com.github.tomakehurst.wiremock.WireMockServer;
import com.github.tomakehurst.wiremock.core.WireMockConfiguration;

import pl.strava.analizator.domain.form.HourlyWeather;
import pl.strava.analizator.domain.form.WeatherHour;

class OpenMeteoArchiveAdapterTest {

    private WireMockServer wireMock;
    private OpenMeteoArchiveAdapter adapter;

    @BeforeEach
    void setUp() {
        wireMock = new WireMockServer(WireMockConfiguration.wireMockConfig().dynamicPort());
        wireMock.start();
        adapter = new OpenMeteoArchiveAdapter(new RestTemplate(), "http://localhost:" + wireMock.port() + "/v1/archive");
    }

    @AfterEach
    void tearDown() {
        wireMock.stop();
    }

    @Test
    void parsesHourlyWeatherInUnixTime() {
        wireMock.stubFor(get(urlPathEqualTo("/v1/archive"))
                .withQueryParam("latitude", equalTo("52.1"))
                .withQueryParam("start_date", equalTo("2025-05-01"))
                .withQueryParam("end_date", equalTo("2025-05-02"))
                .withQueryParam("wind_speed_unit", equalTo("ms"))
                .withQueryParam("timeformat", equalTo("unixtime"))
                .willReturn(aResponse().withHeader("Content-Type", "application/json").withBody("""
                        {"hourly": {
                          "time": [1746086400, 1746090000],
                          "temperature_2m": [11.5, null],
                          "wind_speed_10m": [3.2, 4.0],
                          "wind_direction_10m": [270, 280]
                        }}
                        """)));

        HourlyWeather weather = adapter.fetchHourly(52.1, 21.0, LocalDate.of(2025, 5, 1), LocalDate.of(2025, 5, 2))
                .orElseThrow();

        assertThat(weather.hours()).containsExactly(
                new WeatherHour(Instant.ofEpochSecond(1746086400), 11.5, 3.2, 270.0),
                new WeatherHour(Instant.ofEpochSecond(1746090000), null, 4.0, 280.0));
    }

    @Test
    void rangeWithoutAnyWindDataIsEmpty() {
        wireMock.stubFor(get(urlPathEqualTo("/v1/archive"))
                .willReturn(aResponse().withHeader("Content-Type", "application/json").withBody("""
                        {"hourly": {"time": [1746086400], "temperature_2m": [null],
                          "wind_speed_10m": [null], "wind_direction_10m": [null]}}
                        """)));

        assertThat(adapter.fetchHourly(52.1, 21.0, LocalDate.of(2025, 5, 1), LocalDate.of(2025, 5, 1))).isEmpty();
    }

    @Test
    void providerErrorIsEmpty() {
        wireMock.stubFor(get(urlPathEqualTo("/v1/archive")).willReturn(aResponse().withStatus(429)));

        assertThat(adapter.fetchHourly(52.1, 21.0, LocalDate.of(2025, 5, 1), LocalDate.of(2025, 5, 1))).isEmpty();
    }
}
