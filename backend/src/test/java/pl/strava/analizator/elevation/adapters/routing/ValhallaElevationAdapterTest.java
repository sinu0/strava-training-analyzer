package pl.strava.analizator.elevation.adapters.routing;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.equalToJson;
import static com.github.tomakehurst.wiremock.client.WireMock.post;
import static com.github.tomakehurst.wiremock.client.WireMock.postRequestedFor;
import static com.github.tomakehurst.wiremock.client.WireMock.urlPathEqualTo;
import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.web.client.RestTemplateBuilder;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.github.tomakehurst.wiremock.WireMockServer;
import com.github.tomakehurst.wiremock.core.WireMockConfiguration;

class ValhallaElevationAdapterTest {

    private static final List<double[]> POINTS = List.of(new double[] {50.06, 19.94}, new double[] {50.07, 19.95});

    private WireMockServer wireMock;

    @BeforeEach
    void setUp() {
        wireMock = new WireMockServer(WireMockConfiguration.wireMockConfig().dynamicPort());
        wireMock.start();
    }

    @AfterEach
    void tearDown() {
        wireMock.stop();
    }

    private ValhallaElevationAdapter adapter(Duration readTimeout) {
        return new ValhallaElevationAdapter("http://localhost:" + wireMock.port(), new RestTemplateBuilder(),
                new ObjectMapper(), readTimeout);
    }

    private void stub(int status, String body) {
        wireMock.stubFor(post(urlPathEqualTo("/height")).willReturn(aResponse()
                .withStatus(status).withHeader("Content-Type", "application/json").withBody(body)));
    }

    @Test
    void mapsHeightsKeepingNullsAndSendsTheShape() {
        stub(200, """
                {"shape":[{"lat":50.06,"lon":19.94},{"lat":50.07,"lon":19.95}],"height":[214.0,null]}
                """);

        List<Double> result = adapter(Duration.ofSeconds(10)).lookup(POINTS);

        assertThat(result).containsExactly(214.0, null);
        wireMock.verify(postRequestedFor(urlPathEqualTo("/height")).withRequestBody(equalToJson("""
                {"shape":[{"lat":50.06,"lon":19.94},{"lat":50.07,"lon":19.95}]}
                """)));
    }

    @Test
    void serverErrorGivesNulls() {
        stub(500, "{\"error\":\"boom\"}");

        assertThat(adapter(Duration.ofSeconds(10)).lookup(POINTS)).containsExactly(null, null);
    }

    @Test
    void invalidJsonGivesNulls() {
        stub(200, "not json");

        assertThat(adapter(Duration.ofSeconds(10)).lookup(POINTS)).containsExactly(null, null);
    }

    @Test
    void wrongHeightCountGivesNulls() {
        stub(200, "{\"height\":[214.0]}");

        assertThat(adapter(Duration.ofSeconds(10)).lookup(POINTS)).containsExactly(null, null);
    }

    @Test
    void timeoutGivesNulls() {
        wireMock.stubFor(post(urlPathEqualTo("/height"))
                .willReturn(aResponse().withFixedDelay(1000).withStatus(200).withBody("{\"height\":[1.0,2.0]}")));

        assertThat(adapter(Duration.ofMillis(200)).lookup(POINTS)).containsExactly(null, null);
    }
}
