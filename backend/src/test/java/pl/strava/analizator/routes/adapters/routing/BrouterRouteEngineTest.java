package pl.strava.analizator.routes.adapters.routing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.allOf;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.http.HttpMethod.GET;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestTemplate;

import pl.strava.analizator.routes.domain.RoutePlanningPreferences;
import pl.strava.analizator.routes.domain.RoutePlanningPreferences.ClimbPreference;
import pl.strava.analizator.routes.domain.RoutePlanningPreferences.TrafficPreference;
import pl.strava.analizator.routes.domain.RoutePreview;

class BrouterRouteEngineTest {

    private MockRestServiceServer server;
    private BrouterRouteEngine engine;

    private RoutingProperties properties;

    @BeforeEach
    void setUp() {
        RestTemplate restTemplate = new RestTemplate();
        server = MockRestServiceServer.bindTo(restTemplate).ignoreExpectOrder(true).build();

        properties = new RoutingProperties();
        properties.getBrouter().setBaseUrl("https://routing.test/brouter");
        properties.getBrouter().setAlternativeCandidates(2);

        engine = new BrouterRouteEngine(restTemplate, properties);
    }

    @Test
    void parsesTheRouteAndSurfaceStats() {
        properties.getBrouter().setAlternativeCandidates(1); // QUIETER (default) would fetch alternatives
        server.expect(requestTo(allOf(containsString("profile=safety"), containsString("alternativeidx=0"))))
                .andExpect(method(GET))
                .andRespond(withSuccess(brouterResponse(1500, 80, 300, "safety", 0), MediaType.APPLICATION_JSON));

        List<RoutePreview> candidates = engine.candidates(sampleWaypoints(), RoutePlanningPreferences.defaults());

        assertThat(candidates).hasSize(1);
        RoutePreview preview = candidates.get(0);
        assertThat(preview.getProvider()).isEqualTo("BRouter");
        assertThat(preview.getProfile()).isEqualTo("safety#0");
        assertThat(preview.getDistanceM().intValue()).isEqualTo(1500);
        assertThat(preview.getElevationGainM().intValue()).isEqualTo(80);
        assertThat(preview.getPavedDistanceM().intValue()).isEqualTo(100);
        assertThat(preview.getUnpavedDistanceM().intValue()).isEqualTo(50);
        assertThat(preview.getCyclewayDistanceM().intValue()).isEqualTo(100);
        assertThat(preview.getQuietDistanceM().intValue()).isEqualTo(150);
        assertThat(preview.getCycleRouteDistanceM()).isNull(); // no cycle-route tags → unknown
        assertThat(preview.getNotices()).isEmpty();
        server.verify();
    }

    @Test
    void cycleRouteDistanceComesFromRouteTags() {
        properties.getBrouter().setAlternativeCandidates(1); // QUIETER (default) would fetch alternatives
        String response = brouterResponse(1500, 80, 300, "safety", 0)
                .replace("highway=cycleway surface=asphalt", "highway=cycleway surface=asphalt route_bicycle_rcn=yes");
        server.expect(requestTo(containsString("alternativeidx=0")))
                .andRespond(withSuccess(response, MediaType.APPLICATION_JSON));

        RoutePreview preview = engine.candidates(sampleWaypoints(), RoutePlanningPreferences.defaults()).get(0);

        assertThat(preview.getCycleRouteDistanceM().intValue()).isEqualTo(100);
    }

    @Test
    void busyRoadDistanceComesFromMainRoadClasses() {
        properties.getBrouter().setAlternativeCandidates(1); // QUIETER (default) would fetch alternatives
        String response = brouterResponse(1500, 80, 300, "safety", 0)
                .replace("highway=track surface=gravel", "highway=primary_link surface=asphalt");
        server.expect(requestTo(containsString("alternativeidx=0")))
                .andRespond(withSuccess(response, MediaType.APPLICATION_JSON));

        RoutePreview preview = engine.candidates(sampleWaypoints(), RoutePlanningPreferences.defaults()).get(0);

        assertThat(preview.getBusyRoadDistanceM().intValue()).isEqualTo(50);
    }

    @Test
    void quieterRequestsAlternativesSoTheChainCanAvoidBusyRoads() {
        RoutePlanningPreferences preferences = RoutePlanningPreferences.defaults().toBuilder()
                .trafficPreference(TrafficPreference.QUIETER)
                .climbPreference(ClimbPreference.BALANCED)
                .build();
        server.expect(requestTo(allOf(containsString("profile=safety"), containsString("alternativeidx=0"))))
                .andRespond(withSuccess(brouterResponse(1200, 60, 260, "safety", 0), MediaType.APPLICATION_JSON));
        server.expect(requestTo(allOf(containsString("profile=safety"), containsString("alternativeidx=1"))))
                .andRespond(withSuccess(brouterResponse(1900, 90, 390, "safety", 1), MediaType.APPLICATION_JSON));

        assertThat(engine.candidates(sampleWaypoints(), preferences)).hasSize(2);
        server.verify();
    }

    @Test
    void aFailedAlternativeKeepsTheMainRoute() {
        server.expect(requestTo(allOf(containsString("profile=safety"), containsString("alternativeidx=0"))))
                .andRespond(withSuccess(brouterResponse(1200, 60, 260, "safety", 0), MediaType.APPLICATION_JSON));
        server.expect(requestTo(allOf(containsString("profile=safety"), containsString("alternativeidx=1"))))
                .andRespond(withServerError());

        assertThat(engine.candidates(sampleWaypoints(), RoutePlanningPreferences.defaults()))
                .extracting(RoutePreview::getProfile).containsExactly("safety#0");
        server.verify();
    }

    @Test
    void returnsEveryAlternativeWhenLongerIsRequested() {
        RoutePlanningPreferences preferences = RoutePlanningPreferences.defaults().toBuilder()
                .distancePreference(RoutePlanningPreferences.DistancePreference.LONGER)
                .build();
        server.expect(requestTo(allOf(containsString("profile=safety"), containsString("alternativeidx=0"))))
                .andRespond(withSuccess(brouterResponse(1200, 60, 260, "safety", 0), MediaType.APPLICATION_JSON));
        server.expect(requestTo(allOf(containsString("profile=safety"), containsString("alternativeidx=1"))))
                .andRespond(withSuccess(brouterResponse(1900, 90, 390, "safety", 1), MediaType.APPLICATION_JSON));

        List<RoutePreview> candidates = engine.candidates(sampleWaypoints(), preferences);

        assertThat(candidates).extracting(RoutePreview::getProfile).containsExactly("safety#0", "safety#1");
        assertThat(candidates.get(1).getDistanceM().intValue()).isEqualTo(1900);
        server.verify();
    }

    @Test
    void hillierOnAsphaltDoesNotSwitchToTheGravelProfile() {
        RoutePlanningPreferences preferences = RoutePlanningPreferences.defaults().toBuilder()
                .trafficPreference(TrafficPreference.BALANCED)
                .climbPreference(ClimbPreference.HILLIER)
                .build();
        server.expect(requestTo(allOf(containsString("profile=fastbike"), containsString("alternativeidx=0"))))
                .andRespond(withSuccess(brouterResponse(1200, 60, 260, "fastbike", 0), MediaType.APPLICATION_JSON));
        server.expect(requestTo(allOf(containsString("profile=fastbike"), containsString("alternativeidx=1"))))
                .andRespond(withSuccess(brouterResponse(1300, 90, 280, "fastbike", 1), MediaType.APPLICATION_JSON));

        assertThat(engine.candidates(sampleWaypoints(), preferences))
                .extracting(RoutePreview::getProfile).containsExactly("fastbike#0", "fastbike#1");
        server.verify();
    }

    @Test
    void serverErrorIsThrown() {
        server.expect(requestTo(containsString("routing.test/brouter"))).andRespond(withServerError());

        assertThatThrownBy(() -> engine.candidates(sampleWaypoints(), RoutePlanningPreferences.defaults()))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageNotContaining("19.945");
    }

    private List<double[]> sampleWaypoints() {
        return List.of(
                new double[]{50.0647, 19.9450},
                new double[]{49.9870, 20.0644});
    }

    private String brouterResponse(int distanceM, int ascentM, int timeSec, String profile, int alternativeIndex) {
        return """
                {
                  "type": "FeatureCollection",
                  "features": [
                    {
                      "type": "Feature",
                      "properties": {
                        "name": "brouter_%s_%d",
                        "track-length": "%d",
                        "filtered ascend": "%d",
                        "total-time": "%d",
                        "messages": [
                          ["Longitude", "Latitude", "Elevation", "Distance", "CostPerKm", "ElevCost", "TurnCost", "NodeCost", "InitialCost", "WayTags"],
                          ["19944959", "50064690", "214", "100", "1150", "0", "0", "0", "0", "highway=cycleway surface=asphalt estimated_traffic_class=1"],
                          ["20064400", "49987000", "240", "50", "1150", "0", "0", "0", "0", "highway=track surface=gravel estimated_traffic_class=2"]
                        ]
                      },
                      "geometry": {
                        "type": "LineString",
                        "coordinates": [
                          [19.9450, 50.0647],
                          [20.0644, 49.9870]
                        ]
                      }
                    }
                  ]
                }
                """.formatted(profile, alternativeIndex, distanceM, ascentM, timeSec);
    }
}
