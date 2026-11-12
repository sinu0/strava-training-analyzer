package pl.strava.analizator.infrastructure.routing;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.equalTo;
import static com.github.tomakehurst.wiremock.client.WireMock.matchingJsonPath;
import static com.github.tomakehurst.wiremock.client.WireMock.post;
import static com.github.tomakehurst.wiremock.client.WireMock.postRequestedFor;
import static com.github.tomakehurst.wiremock.client.WireMock.urlPathEqualTo;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.within;

import java.time.Duration;
import java.util.List;
import java.util.Optional;
import java.util.stream.IntStream;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.web.client.RestTemplateBuilder;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.github.tomakehurst.wiremock.WireMockServer;
import com.github.tomakehurst.wiremock.core.WireMockConfiguration;
import com.github.tomakehurst.wiremock.http.Fault;
import com.github.tomakehurst.wiremock.stubbing.Scenario;

import pl.strava.analizator.application.PolylineCodec;
import pl.strava.analizator.domain.heatmap.GeoPoint;
import pl.strava.analizator.domain.heatmap.MatchProfile;
import pl.strava.analizator.domain.heatmap.MatchedTrace;
import pl.strava.analizator.domain.heatmap.MatchedTrace.Edge;
import pl.strava.analizator.domain.heatmap.MatchedTrace.PointType;
import pl.strava.analizator.domain.port.MapMatcher.MapMatcherUnavailableException;

class ValhallaMapMatchingAdapterTest {

    // synthetic points on the equator, ~111 m apart
    private static final List<GeoPoint> TRACE = IntStream.range(0, 3).mapToObj(i -> new GeoPoint(0, i * 0.001)).toList();
    private static final String SHAPE = PolylineCodec.encodeLatLng(
            List.of(new double[] {0, 0}, new double[] {0, 0.001}, new double[] {0, 0.002}), 1e6);

    private WireMockServer wireMock;
    private MapMatchingProperties properties;

    @BeforeEach
    void setUp() {
        wireMock = new WireMockServer(WireMockConfiguration.wireMockConfig().dynamicPort());
        wireMock.start();
        properties = new MapMatchingProperties();
        properties.setEnabled(true);
        properties.setBaseUrl("http://localhost:" + wireMock.port());
    }

    @AfterEach
    void tearDown() {
        wireMock.stop();
    }

    private ValhallaMapMatchingAdapter adapter() {
        return new ValhallaMapMatchingAdapter(properties, new RestTemplateBuilder(), new ObjectMapper());
    }

    private void stub(int status, String body) {
        wireMock.stubFor(post(urlPathEqualTo("/trace_attributes")).willReturn(aResponse()
                .withStatus(status).withHeader("Content-Type", "application/json").withBody(body)));
    }

    private static String success(String shape) {
        return """
                {"units":"kilometers","shape":"%s",
                 "edges":[{"begin_shape_index":0,"end_shape_index":1,"way_id":7},{"begin_shape_index":1,"end_shape_index":2}],
                 "matched_points":[{"type":"matched","edge_index":0,"distance_from_trace_point":1.2},
                                   {"type":"interpolated","edge_index":1,"begin_route_discontinuity":true},
                                   {"type":"unmatched","end_route_discontinuity":true}],
                 "alternate_paths":[]}
                """.formatted(shape);
    }

    @Test
    void mapsShapeEdgesAndPointsAndSendsTheTraceAsPolyline6() {
        stub(200, success(SHAPE));

        MatchedTrace result = adapter().match(TRACE, MatchProfile.PEDESTRIAN).orElseThrow();

        assertThat(result.shape()).hasSize(3);
        assertThat(result.shape().get(2).lng()).isCloseTo(0.002, within(1e-9));
        assertThat(result.edges()).containsExactly(new Edge(0, 1), new Edge(1, 2));
        assertThat(result.points()).containsExactly(
                new MatchedTrace.Point(PointType.MATCHED, 0, false, false),
                new MatchedTrace.Point(PointType.INTERPOLATED, 1, true, false),
                new MatchedTrace.Point(PointType.UNMATCHED, -1, false, true));
        wireMock.verify(postRequestedFor(urlPathEqualTo("/trace_attributes"))
                .withRequestBody(matchingJsonPath("$.encoded_polyline", equalTo(SHAPE)))
                .withRequestBody(matchingJsonPath("$.costing", equalTo("pedestrian")))
                .withRequestBody(matchingJsonPath("$.shape_match", equalTo("map_snap")))
                .withRequestBody(matchingJsonPath("$.trace_options.search_radius", equalTo("25")))
                .withRequestBody(matchingJsonPath("$.filters.action", equalTo("include"))));
    }

    @Test
    void traceOutsideTheTilesIsAFinalNoMatch() {
        stub(400, "{\"error_code\":444,\"error\":\"Map Match algorithm failed to find path\",\"status_code\":400}");

        assertThat(adapter().match(TRACE, MatchProfile.BICYCLE)).isEmpty();
    }

    @Test
    void otherClientErrorsAreAFinalNoMatch() {
        stub(400, "{\"error_code\":153,\"error\":\"Too many shape points\",\"status_code\":400}");

        assertThat(adapter().match(TRACE, MatchProfile.BICYCLE)).isEmpty();
    }

    @Test
    void serverErrorIsTransient() {
        stub(500, "{}");

        assertThatThrownBy(() -> adapter().match(TRACE, MatchProfile.BICYCLE))
                .isInstanceOf(MapMatcherUnavailableException.class);
    }

    @Test
    void connectionFailureIsTransient() {
        wireMock.stubFor(post(urlPathEqualTo("/trace_attributes"))
                .willReturn(aResponse().withFault(Fault.CONNECTION_RESET_BY_PEER)));

        assertThatThrownBy(() -> adapter().match(TRACE, MatchProfile.BICYCLE))
                .isInstanceOf(MapMatcherUnavailableException.class);
    }

    @Test
    void timeoutIsTransient() {
        properties.setTimeout(Duration.ofMillis(200));
        wireMock.stubFor(post(urlPathEqualTo("/trace_attributes"))
                .willReturn(aResponse().withFixedDelay(1000).withStatus(200).withBody(success(SHAPE))));

        assertThatThrownBy(() -> adapter().match(TRACE, MatchProfile.BICYCLE))
                .isInstanceOf(MapMatcherUnavailableException.class);
    }

    @Test
    void tooShortTraceIsNoMatchWithoutACall() {
        assertThat(adapter().match(List.of(new GeoPoint(0, 0)), MatchProfile.BICYCLE)).isEmpty();
        assertThat(adapter().match(List.of(), MatchProfile.BICYCLE)).isEmpty();
        wireMock.verify(0, postRequestedFor(urlPathEqualTo("/trace_attributes")));
    }

    @Test
    void longTraceIsMatchedInChunksAndMergedWithALegBreakAtTheSeam() {
        properties.setMaxChunkPoints(3);
        List<GeoPoint> trace = IntStream.range(0, 5).mapToObj(i -> new GeoPoint(0, i * 0.001)).toList();
        stub(200, success(SHAPE));

        MatchedTrace result = adapter().match(trace, MatchProfile.BICYCLE).orElseThrow();

        // chunks [0..2] and [2..4] share point 2; its second copy is dropped
        wireMock.verify(2, postRequestedFor(urlPathEqualTo("/trace_attributes")));
        assertThat(result.shape()).hasSize(6);
        assertThat(result.edges()).containsExactly(new Edge(0, 1), new Edge(1, 2), new Edge(3, 4), new Edge(4, 5));
        assertThat(result.points()).hasSize(trace.size());
        assertThat(result.points()).extracting(MatchedTrace.Point::edgeIndex).containsExactly(0, 1, -1, 3, -1);
        assertThat(result.edges().get(2).beginShapeIndex()).isNotEqualTo(result.edges().get(1).endShapeIndex());
    }

    @Test
    void chunksAreAlsoCutByDistance() {
        properties.setMaxChunkKm(0.25); // ~2 hops of 111 m per chunk
        List<GeoPoint> trace = IntStream.range(0, 5).mapToObj(i -> new GeoPoint(0, i * 0.001)).toList();
        stub(200, success(SHAPE));

        assertThat(adapter().match(trace, MatchProfile.BICYCLE).orElseThrow().points()).hasSize(5);
        wireMock.verify(2, postRequestedFor(urlPathEqualTo("/trace_attributes")));
    }

    @Test
    void chunkOutsideTheTilesBecomesUnmatchedPoints() {
        properties.setMaxChunkPoints(3);
        List<GeoPoint> trace = IntStream.range(0, 5).mapToObj(i -> new GeoPoint(0, i * 0.001)).toList();
        wireMock.stubFor(post(urlPathEqualTo("/trace_attributes")).inScenario("chunks")
                .whenScenarioStateIs(Scenario.STARTED).willSetStateTo("second")
                .willReturn(aResponse().withStatus(200).withBody(success(SHAPE))));
        wireMock.stubFor(post(urlPathEqualTo("/trace_attributes")).inScenario("chunks")
                .whenScenarioStateIs("second")
                .willReturn(aResponse().withStatus(400).withBody("{\"error_code\":444}")));

        MatchedTrace result = adapter().match(trace, MatchProfile.BICYCLE).orElseThrow();

        assertThat(result.edges()).hasSize(2);
        assertThat(result.points()).extracting(MatchedTrace.Point::type).containsExactly(PointType.MATCHED, PointType.INTERPOLATED, PointType.UNMATCHED,
                PointType.UNMATCHED, PointType.UNMATCHED);
        assertThat(result.points().get(4).edgeIndex()).isEqualTo(-1);
    }

    @Test
    void everyChunkOutsideTheTilesIsNoMatch() {
        properties.setMaxChunkPoints(3);
        stub(400, "{\"error_code\":444}");

        Optional<MatchedTrace> result = adapter().match(
                IntStream.range(0, 5).mapToObj(i -> new GeoPoint(0, i * 0.001)).toList(), MatchProfile.BICYCLE);

        assertThat(result).isEmpty();
    }

    @Test
    void disabledByDefault() {
        assertThat(new ValhallaMapMatchingAdapter(new MapMatchingProperties(), new RestTemplateBuilder(),
                new ObjectMapper()).isEnabled()).isFalse();
    }
}
