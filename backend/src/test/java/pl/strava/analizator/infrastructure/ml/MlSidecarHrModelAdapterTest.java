package pl.strava.analizator.infrastructure.ml;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.equalTo;
import static com.github.tomakehurst.wiremock.client.WireMock.matchingJsonPath;
import static com.github.tomakehurst.wiremock.client.WireMock.post;
import static com.github.tomakehurst.wiremock.client.WireMock.postRequestedFor;
import static com.github.tomakehurst.wiremock.client.WireMock.urlPathEqualTo;
import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.web.client.RestTemplateBuilder;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.github.tomakehurst.wiremock.WireMockServer;
import com.github.tomakehurst.wiremock.core.WireMockConfiguration;

import pl.strava.analizator.domain.hrmodel.HrModelResult;
import pl.strava.analizator.domain.hrmodel.HrSeries;

class MlSidecarHrModelAdapterTest {

    private static final UUID RIDE = UUID.fromString("22222222-2222-2222-2222-222222222222");
    private WireMockServer wireMock;
    private MlSidecarHrModelAdapter adapter;

    @BeforeEach
    void setUp() {
        wireMock = new WireMockServer(WireMockConfiguration.wireMockConfig().dynamicPort());
        wireMock.start();
        MlProperties properties = new MlProperties();
        properties.setEnabled(true);
        properties.setBaseUrl("http://localhost:" + wireMock.port());
        adapter = new MlSidecarHrModelAdapter(properties, new RestTemplateBuilder(), new ObjectMapper());
    }

    @AfterEach
    void tearDown() {
        wireMock.stop();
    }

    @Test
    void sendsSeriesAndParsesDaysAndCardiacCost() {
        wireMock.stubFor(post(urlPathEqualTo("/v1/hr-model/rolling")).willReturn(aResponse()
                .withHeader("Content-Type", "application/json").withBody("""
                        {"modelVersion": "hr-model-1", "hrMax": 186.5,
                         "days": [{"date": "2026-05-01", "tau": 40, "r2": 0.81, "rides": 4, "trustWeight": 1.0,
                                   "hrAt150": 128.5, "hrAt200": 141.0, "hrAt250": null, "pLt1": 170.2, "pLt2": 260.1,
                                   "pAt80HrMax": 235.0, "pAt90HrMax": null}],
                         "rides": [{"id": "22222222-2222-2222-2222-222222222222", "residualBpm": -3.4,
                                    "durability": [{"fromKj": 0, "toKj": 1000, "residualBpm": -2.0, "minutes": 40.5},
                                                   {"fromKj": 2000, "toKj": null, "residualBpm": 1.5, "minutes": 12.0}]}]}
                        """)));
        HrSeries series = new HrSeries(RIDE, LocalDate.of(2026, 5, 1), 5, new double[] {200, 210}, new double[] {140, 141},
                new boolean[] {true, false}, new double[] {1, 2}, 14.0, 0.5, new boolean[] {true, false}, true);

        HrModelResult result = adapter.rolling(List.of(series), 186);

        assertThat(result.days()).singleElement().satisfies(day -> {
            assertThat(day.tau()).isEqualTo(40.0);
            assertThat(day.hrAt250()).isNull();
            assertThat(day.pAt80HrMax()).isEqualTo(235.0);
        });
        assertThat(result.rides()).singleElement().satisfies(ride -> {
            assertThat(ride.residualBpm()).isEqualTo(-3.4);
            assertThat(ride.durability()).hasSize(2);
            assertThat(ride.durability().get(1).toKj()).isNull();
        });
        wireMock.verify(postRequestedFor(urlPathEqualTo("/v1/hr-model/rolling"))
                .withRequestBody(matchingJsonPath("$.rides[0].usable[1]", equalTo("false")))
                .withRequestBody(matchingJsonPath("$.rides[0].weight", equalTo("0.5")))
                .withRequestBody(matchingJsonPath("$.rides[0].breaks[0]", equalTo("true")))
                .withRequestBody(matchingJsonPath("$.rides[0].indoor", equalTo("true")))
                .withRequestBody(matchingJsonPath("$.config.hrMax", equalTo("186"))));
    }
}
