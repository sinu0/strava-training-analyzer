package pl.strava.analizator.routes.adapters.routing;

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

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.web.client.RestTemplateBuilder;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.github.tomakehurst.wiremock.WireMockServer;
import com.github.tomakehurst.wiremock.core.WireMockConfiguration;
import com.github.tomakehurst.wiremock.http.Fault;

import pl.strava.analizator.application.PolylineCodec;
import pl.strava.analizator.routes.domain.RoutePlanningPreferences;
import pl.strava.analizator.routes.domain.RoutePlanningPreferences.ClimbPreference;
import pl.strava.analizator.routes.domain.RoutePlanningPreferences.DistancePreference;
import pl.strava.analizator.routes.domain.RoutePlanningPreferences.SurfacePreference;
import pl.strava.analizator.routes.domain.RoutePlanningPreferences.TrafficPreference;
import pl.strava.analizator.routes.domain.RoutePreview;

class ValhallaRouteEngineTest {

    // synthetic points on the equator, ~111 m apart
    private static final double[] A = {0, 0};
    private static final double[] B = {0, 0.001};
    private static final double[] C = {0, 0.002};
    private static final List<double[]> WAYPOINTS = List.of(A, C);
    private static final String NO_ELEVATION = "[-500.0,-500.0]";
    private static final String EDGES = """
            {"edges":[
              {"length":0.1,"surface":"paved_smooth","use":"road","road_class":"residential","cycle_lane":"none","bicycle_network":0},
              {"length":0.2,"surface":"paved","use":"road","road_class":"primary","cycle_lane":"dedicated","bicycle_network":0},
              {"length":0.3,"surface":"gravel","use":"track","road_class":"service_other","cycle_lane":"none","bicycle_network":2},
              {"length":0.05,"surface":"dirt","use":"path","road_class":"service_other"}
            ]}""";

    private final ObjectMapper mapper = new ObjectMapper();
    private WireMockServer wireMock;
    private RoutingProperties properties;

    @BeforeEach
    void setUp() {
        wireMock = new WireMockServer(WireMockConfiguration.wireMockConfig().dynamicPort());
        wireMock.start();
        properties = new RoutingProperties();
        properties.getValhalla().setBaseUrl("http://localhost:" + wireMock.port());
        stub("/trace_attributes", 200, EDGES);
    }

    @AfterEach
    void tearDown() {
        wireMock.stop();
    }

    private ValhallaRouteEngine engine() {
        return new ValhallaRouteEngine(properties, new RestTemplateBuilder(), mapper);
    }

    private void stub(String path, int status, String body) {
        wireMock.stubFor(post(urlPathEqualTo(path)).willReturn(aResponse()
                .withStatus(status).withHeader("Content-Type", "application/json").withBody(body)));
    }

    private static String shape(double[]... points) {
        return PolylineCodec.encodeLatLng(List.of(points), 1e6);
    }

    private static String leg(String shape, String elevation) {
        return "{\"shape\":\"%s\",\"elevation_interval\":30.0,\"elevation\":%s}".formatted(shape, elevation);
    }

    private static String trip(double lengthKm, double timeSec, String... legs) {
        return "{\"legs\":[%s],\"summary\":{\"length\":%s,\"time\":%s}}"
                .formatted(String.join(",", legs), lengthKm, timeSec);
    }

    private static String routeResponse(String trip, String... alternates) {
        StringBuilder json = new StringBuilder("{\"trip\":").append(trip);
        if (alternates.length > 0) {
            json.append(",\"alternates\":[");
            for (int i = 0; i < alternates.length; i++) {
                json.append(i == 0 ? "" : ",").append("{\"trip\":").append(alternates[i]).append('}');
            }
            json.append(']');
        }
        return json.append('}').toString();
    }

    private JsonNode routeRequest() throws Exception {
        return mapper.readTree(wireMock.findAll(postRequestedFor(urlPathEqualTo("/route"))).get(0).getBodyAsString());
    }

    private void stubSimpleRoute() {
        stub("/route", 200, routeResponse(trip(0.222, 40.4, leg(shape(A, B, C), NO_ELEVATION))));
    }

    @Test
    void defaultPreferencesAskForAQuietRoadBikeRoute() throws Exception {
        stubSimpleRoute();

        List<RoutePreview> candidates = engine().candidates(WAYPOINTS, RoutePlanningPreferences.defaults());

        assertThat(candidates).hasSize(1);
        assertThat(candidates.get(0).getProvider()).isEqualTo("Valhalla");
        assertThat(candidates.get(0).getProfile()).isEqualTo("road");
        wireMock.verify(postRequestedFor(urlPathEqualTo("/route"))
                .withRequestBody(matchingJsonPath("$.costing", equalTo("bicycle")))
                .withRequestBody(matchingJsonPath("$.shape_format", equalTo("polyline6")))
                .withRequestBody(matchingJsonPath("$.directions_type", equalTo("none"))));
        JsonNode request = routeRequest();
        assertThat(request.path("elevation_interval").asInt()).isEqualTo(30);
        assertThat(request.path("locations").get(1).path("lon").asDouble()).isEqualTo(0.002);
        JsonNode bicycle = request.path("costing_options").path("bicycle");
        assertThat(bicycle.path("bicycle_type").asText()).isEqualTo("Road");
        assertThat(bicycle.path("avoid_bad_surfaces").asDouble()).isEqualTo(1.0);
        assertThat(bicycle.path("use_roads").asDouble()).isEqualTo(0.1);
        assertThat(bicycle.path("use_hills").asDouble()).isEqualTo(0.5);
        assertThat(bicycle.path("use_ferry").asDouble()).isZero();
        assertThat(bicycle.has("shortest")).isFalse();
        assertThat(request.path("alternates").asInt()).isEqualTo(2);
    }

    @Test
    void gravelDirectHillierMapsToMountainWithAlternates() throws Exception {
        stubSimpleRoute();

        RoutePreview preview = engine().candidates(WAYPOINTS, RoutePlanningPreferences.builder()
                .surfacePreference(SurfacePreference.GRAVEL)
                .trafficPreference(TrafficPreference.DIRECT)
                .climbPreference(ClimbPreference.HILLIER)
                .build()).get(0);

        assertThat(preview.getProfile()).isEqualTo("mountain");
        JsonNode request = routeRequest();
        JsonNode bicycle = request.path("costing_options").path("bicycle");
        assertThat(bicycle.path("bicycle_type").asText()).isEqualTo("Mountain");
        assertThat(bicycle.path("avoid_bad_surfaces").asDouble()).isZero();
        assertThat(bicycle.path("use_roads").asDouble()).isEqualTo(0.1);
        assertThat(bicycle.path("use_hills").asDouble()).isEqualTo(1.0);
        assertThat(request.path("alternates").asInt()).isEqualTo(2);
    }

    @Test
    void balancedShortestFlatterMapsToHybridShortest() throws Exception {
        stubSimpleRoute();

        RoutePreview preview = engine().candidates(WAYPOINTS, RoutePlanningPreferences.builder()
                .surfacePreference(SurfacePreference.BALANCED)
                .trafficPreference(TrafficPreference.BALANCED)
                .distancePreference(DistancePreference.SHORTEST)
                .climbPreference(ClimbPreference.FLATTER)
                .build()).get(0);

        assertThat(preview.getProfile()).isEqualTo("hybrid-shortest");
        JsonNode request = routeRequest();
        JsonNode bicycle = request.path("costing_options").path("bicycle");
        assertThat(bicycle.path("bicycle_type").asText()).isEqualTo("Hybrid");
        assertThat(bicycle.path("avoid_bad_surfaces").asDouble()).isEqualTo(0.5);
        assertThat(bicycle.path("use_roads").asDouble()).isEqualTo(0.4);
        assertThat(bicycle.path("use_hills").asDouble()).isZero();
        assertThat(bicycle.path("shortest").asBoolean()).isTrue();
        assertThat(request.path("alternates").asInt()).isEqualTo(2);
    }

    @Test
    void longerAsksForAlternatesAndEachBecomesACandidate() throws Exception {
        stub("/route", 200, routeResponse(
                trip(1.2, 300, leg(shape(A, C), NO_ELEVATION)),
                trip(1.9, 400, leg(shape(A, B, C), NO_ELEVATION)),
                trip(2.5, 500, leg(shape(A, B, C), NO_ELEVATION))));

        List<RoutePreview> candidates = engine().candidates(WAYPOINTS, RoutePlanningPreferences.defaults().toBuilder()
                .distancePreference(DistancePreference.LONGER).build());

        assertThat(routeRequest().path("alternates").asInt()).isEqualTo(2);
        assertThat(candidates).extracting(RoutePreview::getProfile).containsExactly("road", "road#1", "road#2");
        assertThat(candidates).extracting(c -> c.getDistanceM().intValue()).containsExactly(1200, 1900, 2500);
    }

    @Test
    void legsAreConcatenatedWithoutTheRepeatedJoinPoint() {
        stub("/route", 200, routeResponse(trip(15.109, 2358.1,
                leg(shape(A, B), NO_ELEVATION), leg(shape(B, C), NO_ELEVATION))));

        RoutePreview preview = engine().candidates(List.of(A, B, C), RoutePlanningPreferences.defaults()).get(0);

        assertThat(preview.getPolyline()).hasSize(3);
        assertThat(preview.getPolyline().get(2)[1]).isCloseTo(0.002, within(1e-9));
        assertThat(preview.getDistanceM().intValue()).isEqualTo(15109);
        assertThat(preview.getEstimatedTimeSec()).isEqualTo(2358);
        assertThat(preview.getEstimatedTss()).isZero();
        assertThat(preview.getNotices()).isEmpty();
    }

    @Test
    void missingElevationTilesGiveZeroGain() {
        stubSimpleRoute();

        assertThat(engine().candidates(WAYPOINTS, RoutePlanningPreferences.defaults()).get(0)
                .getElevationGainM().intValue()).isZero();
    }

    @Test
    void elevationOfAllLegsGivesTheFilteredAscent() {
        stub("/route", 200, routeResponse(trip(0.222, 40, leg(shape(A, B), "[200.0,210.0,230.0]"),
                leg(shape(B, C), "[230.0,220.0,null,250.0,252.0]"))));

        assertThat(engine().candidates(WAYPOINTS, RoutePlanningPreferences.defaults()).get(0)
                .getElevationGainM().intValue()).isEqualTo(60);
    }

    @Test
    void surfaceStatsComeFromTraceAttributesOfTheWholeRoute() {
        stubSimpleRoute();

        RoutePreview preview = engine().candidates(WAYPOINTS, RoutePlanningPreferences.defaults()).get(0);

        assertThat(preview.getPavedDistanceM().intValue()).isEqualTo(300);
        assertThat(preview.getUnpavedDistanceM().intValue()).isEqualTo(350);
        assertThat(preview.getCyclewayDistanceM().intValue()).isEqualTo(550);
        assertThat(preview.getQuietDistanceM().intValue()).isEqualTo(450);
        assertThat(preview.getBusyRoadDistanceM().intValue()).isEqualTo(200);
        assertThat(preview.getCycleRouteDistanceM().intValue()).isEqualTo(300); // bicycle_network > 0 only
        wireMock.verify(postRequestedFor(urlPathEqualTo("/trace_attributes"))
                .withRequestBody(matchingJsonPath("$.encoded_polyline", equalTo(shape(A, B, C))))
                .withRequestBody(matchingJsonPath("$.shape_match", equalTo("walk_or_snap")))
                .withRequestBody(matchingJsonPath("$.costing", equalTo("bicycle")))
                .withRequestBody(matchingJsonPath("$.filters.action", equalTo("include"))));
    }

    @Test
    void failedTraceAttributesKeepsTheRouteWithoutStats() {
        stubSimpleRoute();
        stub("/trace_attributes", 500, "{}");

        RoutePreview preview = engine().candidates(WAYPOINTS, RoutePlanningPreferences.defaults()).get(0);

        assertThat(preview.getDistanceM().intValue()).isEqualTo(222);
        assertThat(preview.getPavedDistanceM()).isNull();
        assertThat(preview.getUnpavedDistanceM()).isNull();
    }

    @Test
    void noSuitableEdgesIsAFailure() {
        stub("/route", 400, "{\"error_code\":171,\"error\":\"No suitable edges near location\",\"status_code\":400}");

        assertFails();
    }

    @Test
    void serverErrorIsAFailure() {
        stub("/route", 500, "{}");

        assertFails();
    }

    @Test
    void invalidJsonIsAFailure() {
        stub("/route", 200, "not json");

        assertFails();
    }

    @Test
    void connectionResetIsAFailure() {
        wireMock.stubFor(post(urlPathEqualTo("/route")).willReturn(aResponse().withFault(Fault.CONNECTION_RESET_BY_PEER)));

        assertFails();
    }

    @Test
    void timeoutIsAFailure() {
        properties.getValhalla().setTimeout(Duration.ofMillis(200));
        wireMock.stubFor(post(urlPathEqualTo("/route")).willReturn(aResponse().withFixedDelay(1000).withStatus(200)
                .withBody(routeResponse(trip(0.2, 40, leg(shape(A, C), NO_ELEVATION))))));

        assertFails();
    }

    private void assertFails() {
        assertThatThrownBy(() -> engine().candidates(WAYPOINTS, RoutePlanningPreferences.defaults()))
                .isInstanceOf(IllegalStateException.class);
    }
}
