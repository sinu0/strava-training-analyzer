package pl.strava.analizator.infrastructure.routing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Supplier;

import org.junit.jupiter.api.Test;

import pl.strava.analizator.domain.model.RoutePlanningPreferences;
import pl.strava.analizator.domain.model.RoutePlanningPreferences.DistancePreference;
import pl.strava.analizator.domain.model.RoutePlanningPreferences.SurfacePreference;
import pl.strava.analizator.domain.model.RoutePlanningPreferences.TrafficPreference;
import pl.strava.analizator.domain.model.RoutePreview;

class RoutingChainAdapterTest {

    private static final List<double[]> WAYPOINTS = List.of(new double[]{50.0, 19.9}, new double[]{50.1, 20.0});

    private final List<String> calls = new ArrayList<>();

    private RouteEngine engine(String name, Supplier<List<RoutePreview>> result) {
        return new RouteEngine() {
            @Override
            public String name() {
                return name;
            }

            @Override
            public List<RoutePreview> candidates(List<double[]> waypoints, RoutePlanningPreferences prefs) {
                calls.add(name);
                return result.get();
            }
        };
    }

    private RouteEngine failing(String name) {
        return engine(name, () -> {
            throw new IllegalStateException("boom");
        });
    }

    private static RoutePreview route(String provider, int distanceM, Integer unpavedM) {
        return RoutePreview.builder()
                .polyline(WAYPOINTS)
                .distanceM(BigDecimal.valueOf(distanceM))
                .elevationGainM(BigDecimal.ZERO)
                .provider(provider)
                .profile(provider + distanceM)
                .unpavedDistanceM(unpavedM == null ? null : BigDecimal.valueOf(unpavedM))
                .notices(List.of())
                .build();
    }

    private static RoutingChainAdapter chain(List<String> order, RouteEngine... engines) {
        RoutingProperties properties = new RoutingProperties();
        properties.setEngines(order);
        return new RoutingChainAdapter(List.of(engines), properties);
    }

    @Test
    void usesTheEnginesInTheConfiguredOrder() {
        RoutingChainAdapter adapter = chain(List.of("Valhalla", "brouter"),
                engine("brouter", () -> List.of(route("BRouter", 1000, null))),
                engine("valhalla", () -> List.of(route("Valhalla", 1000, null))));

        RoutePreview preview = adapter.calculateRoute(WAYPOINTS, RoutePlanningPreferences.defaults());

        assertThat(preview.getProvider()).isEqualTo("Valhalla");
        assertThat(preview.getNotices()).isEmpty();
        assertThat(calls).containsExactly("valhalla");
    }

    @Test
    void failingEngineFallsBackToTheNextWithOneNotice() {
        RoutingChainAdapter adapter = chain(List.of("valhalla", "brouter"),
                failing("valhalla"),
                engine("brouter", () -> List.of(route("BRouter", 1000, null))));

        RoutePreview preview = adapter.calculateRoute(WAYPOINTS, RoutePlanningPreferences.defaults());

        assertThat(preview.getProvider()).isEqualTo("BRouter");
        assertThat(preview.getNotices()).containsExactly(RoutePreview.NOTICE_ENGINE_FALLBACK);
    }

    @Test
    void allEnginesFailingGivesAStraightLine() {
        RoutingChainAdapter adapter = chain(List.of("valhalla", "brouter"),
                failing("valhalla"), failing("brouter"));

        RoutePreview preview = adapter.calculateRoute(WAYPOINTS, RoutePlanningPreferences.defaults());

        assertThat(preview.getProvider()).isEqualTo("MANUAL");
        assertThat(preview.getProfile()).isEqualTo("straight-line");
        assertThat(preview.getPolyline()).hasSize(2);
        assertThat(preview.getNotices())
                .containsExactly(RoutePreview.NOTICE_ENGINE_FALLBACK, RoutePreview.NOTICE_STRAIGHT_LINE);
    }

    @Test
    void selectsTheBestCandidateForThePreferences() {
        RoutingChainAdapter adapter = chain(List.of("valhalla"), engine("valhalla",
                () -> List.of(route("Valhalla", 1200, null), route("Valhalla", 1900, null))));

        RoutePreview preview = adapter.calculateRoute(WAYPOINTS, RoutePlanningPreferences.defaults().toBuilder()
                .distancePreference(DistancePreference.LONGER).build());

        assertThat(preview.getDistanceM().intValue()).isEqualTo(1900);
    }

    @Test
    void quieterTakesAModestDetourAroundBusyRoads() {
        // measured Kraków→Olkusz: 39.2 km with 14.2 km on DK94 vs 42.6 km without it
        RoutePreview onDk94 = route("Valhalla", 39_200, 0).toBuilder().busyRoadDistanceM(BigDecimal.valueOf(14_200)).build();
        RoutePreview quiet = route("Valhalla", 42_600, 0).toBuilder().busyRoadDistanceM(BigDecimal.ZERO).build();
        RoutingChainAdapter adapter = chain(List.of("valhalla"), engine("valhalla", () -> List.of(onDk94, quiet)));

        assertThat(adapter.calculateRoute(WAYPOINTS, RoutePlanningPreferences.defaults()).getDistanceM().intValue())
                .isEqualTo(42_600);
        assertThat(adapter.calculateRoute(WAYPOINTS, RoutePlanningPreferences.defaults().toBuilder()
                .trafficPreference(TrafficPreference.DIRECT).build()).getDistanceM().intValue()).isEqualTo(39_200);
    }

    @Test
    void surfacePreferenceExcludesOrSeeksUnpaved() {
        RoutingChainAdapter shorterGravel = chain(List.of("valhalla"), engine("valhalla",
                () -> List.of(route("Valhalla", 12_700, 6_000), route("Valhalla", 14_300, 0))));
        RoutingChainAdapter longerGravel = chain(List.of("valhalla"), engine("valhalla",
                () -> List.of(route("Valhalla", 12_700, 0), route("Valhalla", 14_300, 6_000))));
        RoutePlanningPreferences gravel = RoutePlanningPreferences.defaults().toBuilder()
                .surfacePreference(SurfacePreference.GRAVEL).build();

        assertThat(shorterGravel.calculateRoute(WAYPOINTS, RoutePlanningPreferences.defaults()).getDistanceM().intValue())
                .isEqualTo(14_300);
        assertThat(longerGravel.calculateRoute(WAYPOINTS, gravel).getDistanceM().intValue()).isEqualTo(14_300);
    }

    @Test
    void unpavedNoticeOnlyAboveMaxOf500mAnd3Percent() {
        assertThat(noticesFor(route("Valhalla", 10_000, 499))).isEmpty();
        assertThat(noticesFor(route("Valhalla", 10_000, 500))).containsExactly(RoutePreview.NOTICE_UNPAVED_SECTIONS);
        assertThat(noticesFor(route("Valhalla", 60_000, 1_700))).isEmpty();
        assertThat(noticesFor(route("Valhalla", 60_000, 1_800))).containsExactly(RoutePreview.NOTICE_UNPAVED_SECTIONS);
    }

    private List<String> noticesFor(RoutePreview candidate) {
        return chain(List.of("valhalla"), engine("valhalla", () -> List.of(candidate)))
                .calculateRoute(WAYPOINTS, RoutePlanningPreferences.defaults()).getNotices();
    }

    @Test
    void unknownEngineNameFailsAtStartup() {
        assertThatThrownBy(() -> chain(List.of("osrm"), engine("valhalla", List::of)))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("osrm");
    }
}
