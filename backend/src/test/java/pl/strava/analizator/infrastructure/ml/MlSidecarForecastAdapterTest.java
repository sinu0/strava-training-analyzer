package pl.strava.analizator.infrastructure.ml;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.containing;
import static com.github.tomakehurst.wiremock.client.WireMock.equalTo;
import static com.github.tomakehurst.wiremock.client.WireMock.matchingJsonPath;
import static com.github.tomakehurst.wiremock.client.WireMock.post;
import static com.github.tomakehurst.wiremock.client.WireMock.postRequestedFor;
import static com.github.tomakehurst.wiremock.client.WireMock.urlPathEqualTo;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.web.client.RestTemplateBuilder;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.github.tomakehurst.wiremock.WireMockServer;
import com.github.tomakehurst.wiremock.core.WireMockConfiguration;

class MlSidecarForecastAdapterTest {

    private WireMockServer wireMock;
    private MlSidecarForecastAdapter adapter;

    @BeforeEach
    void setUp() {
        wireMock = new WireMockServer(WireMockConfiguration.wireMockConfig().dynamicPort());
        wireMock.start();
        MlProperties properties = new MlProperties();
        properties.setEnabled(true);
        properties.setBaseUrl("http://localhost:" + wireMock.port());
        adapter = new MlSidecarForecastAdapter(properties, new RestTemplateBuilder(), new ObjectMapper());
    }

    @AfterEach
    void tearDown() {
        wireMock.stop();
    }

    @Test
    void sendsNullTssForAnUnknownRideDayAndZeroForOtherwiseEmptySrpeOnlyDays() {
        wireMock.stubFor(post(urlPathEqualTo("/v1/forecast/walk-forward")).willReturn(aResponse()
                .withHeader("Content-Type", "application/json").withBody("{\"trusted\": false}")));
        Map<LocalDate, Double> tss = new HashMap<>();
        tss.put(LocalDate.of(2026, 5, 1), 55.0);
        tss.put(LocalDate.of(2026, 5, 2), null);
        Map<LocalDate, Double> srpe = Map.of(LocalDate.of(2026, 5, 3), 120.0);

        adapter.forecast(tss, srpe, Map.of());

        wireMock.verify(postRequestedFor(urlPathEqualTo("/v1/forecast/walk-forward"))
                .withRequestBody(matchingJsonPath("$.loads[0].tss", equalTo("55.0")))
                .withRequestBody(containing("{\"date\":\"2026-05-02\",\"tss\":null"))
                .withRequestBody(matchingJsonPath("$.loads[2].tss", equalTo("0.0")))
                .withRequestBody(matchingJsonPath("$.loads[2].srpe", equalTo("120.0"))));
    }
}
