package pl.strava.analizator.form.adapters.ml;

import pl.strava.analizator.infrastructure.ml.MlProperties;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.matchingJsonPath;
import static com.github.tomakehurst.wiremock.client.WireMock.post;
import static com.github.tomakehurst.wiremock.client.WireMock.postRequestedFor;
import static com.github.tomakehurst.wiremock.client.WireMock.urlPathEqualTo;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.web.client.RestTemplateBuilder;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.github.tomakehurst.wiremock.WireMockServer;
import com.github.tomakehurst.wiremock.core.WireMockConfiguration;

import pl.strava.analizator.form.domain.FormEffortSample;
import pl.strava.analizator.form.domain.FormModelResult;

class MlSidecarFormModelAdapterTest {

    private static final UUID EFFORT = UUID.fromString("11111111-1111-1111-1111-111111111111");

    private WireMockServer wireMock;
    private MlProperties properties;
    private MlSidecarFormModelAdapter adapter;

    @BeforeEach
    void setUp() {
        wireMock = new WireMockServer(WireMockConfiguration.wireMockConfig().dynamicPort());
        wireMock.start();
        properties = new MlProperties();
        properties.setEnabled(true);
        properties.setBaseUrl("http://localhost:" + wireMock.port());
        adapter = new MlSidecarFormModelAdapter(properties, new RestTemplateBuilder(), new ObjectMapper());
    }

    @AfterEach
    void tearDown() {
        wireMock.stop();
    }

    @Test
    void sendsRowsAndParsesOutOfSamplePredictions() {
        wireMock.stubFor(post(urlPathEqualTo("/v1/form/walk-forward")).willReturn(aResponse()
                .withHeader("Content-Type", "application/json").withBody("""
                        {"modelVersion": "day-form-1",
                         "metrics": {"speed": {"champion": "lightgbm", "trusted": true}},
                         "predictions": [{"id": "11111111-1111-1111-1111-111111111111", "logSpeed": 1.55, "logPower": null}]}
                        """)));

        FormModelResult result = adapter.walkForward(List.of(sample()));

        assertThat(result.modelVersion()).isEqualTo("day-form-1");
        assertThat(result.predictions().get(EFFORT).logSpeed()).isEqualTo(1.55);
        assertThat(result.predictions().get(EFFORT).logPower()).isNull();
        assertThat(result.metrics()).containsKey("speed");
        wireMock.verify(postRequestedFor(urlPathEqualTo("/v1/form/walk-forward"))
                .withRequestBody(matchingJsonPath("$.rows[0].id", com.github.tomakehurst.wiremock.client.WireMock.equalTo(EFFORT.toString())))
                .withRequestBody(matchingJsonPath("$.rows[0].date", com.github.tomakehurst.wiremock.client.WireMock.equalTo("2025-05-01")))
                .withRequestBody(matchingJsonPath("$.rows[0].segmentId", com.github.tomakehurst.wiremock.client.WireMock.equalTo("7")))
                .withRequestBody(matchingJsonPath("$.rows[0].features.priorLogSpeed"))
                .withRequestBody(matchingJsonPath("$.rows[0].gear", com.github.tomakehurst.wiremock.client.WireMock.equalTo("bike-1")))
                .withRequestBody(matchingJsonPath("$.config.minTrainRows")));
    }

    @Test
    void sidecarFailureIsReported() {
        wireMock.stubFor(post(urlPathEqualTo("/v1/form/walk-forward")).willReturn(aResponse().withStatus(500)));

        assertThatThrownBy(() -> adapter.walkForward(List.of(sample())))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("ML sidecar");
    }

    @Test
    void anAnswerWithoutPredictionsFailsInsteadOfClearingTheScores() {
        wireMock.stubFor(post(urlPathEqualTo("/v1/form/walk-forward")).willReturn(aResponse().withStatus(200)
                .withHeader("Content-Type", "application/json").withBody("{\"modelVersion\": \"x\", \"metrics\": {}}")));

        assertThatThrownBy(() -> adapter.walkForward(List.of(sample())))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("no predictions");
    }

    @Test
    void disabledWhenFlagIsOff() {
        properties.setEnabled(false);

        assertThat(adapter.isEnabled()).isFalse();
    }

    private static FormEffortSample sample() {
        return new FormEffortSample(EFFORT, UUID.randomUUID(), 7L, OffsetDateTime.parse("2025-05-01T08:00:00Z"),
                LocalDate.of(2025, 5, 1), 1.6, null, 1.58, null, 3, 0, 1000, 3.5, 35.0, 200, 150.0, 85.0,
                600.0, null, 2.0, 1.0, 14.0, 10, "bike-1");
    }
}
