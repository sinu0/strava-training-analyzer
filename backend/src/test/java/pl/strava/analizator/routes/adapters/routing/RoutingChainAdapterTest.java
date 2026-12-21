package pl.strava.analizator.routes.adapters.routing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Supplier;

import org.junit.jupiter.api.Test;

import com.fasterxml.jackson.databind.ObjectMapper;

import pl.strava.analizator.routes.domain.RoutePlanningPreferences;
import pl.strava.analizator.routes.domain.RoutePlanningPreferences.DistancePreference;
import pl.strava.analizator.routes.domain.RoutePlanningPreferences.RoutePreferenceStrength;
import pl.strava.analizator.routes.domain.RoutePlanningPreferences.SurfacePreference;
import pl.strava.analizator.routes.domain.RoutePlanningPreferences.TrafficPreference;
import pl.strava.analizator.routes.domain.RoutePreview;
import pl.strava.analizator.domain.port.RideFamiliarity;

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
        return chain(order, polyline -> 0, engines);
    }

    private static RoutingChainAdapter chain(List<String> order, RideFamiliarity familiarity, RouteEngine... engines) {
        RoutingProperties properties = new RoutingProperties();
        properties.setEngines(order);
        return new RoutingChainAdapter(List.of(engines), properties, familiarity);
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
        // 0.1° north and east near Kraków ≈ 13.2 km as the crow flies
        assertThat(preview.getDistanceM().doubleValue()).isBetween(13_000.0, 13_400.0);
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
    void familiarRoadsWinAModestDetourUnlessOff() {
        // 30 km direct vs 32 km with 20 km on roads the athlete has ridden
        RoutePreview direct = route("Valhalla", 30_000, 0);
        RoutePreview familiar = route("Valhalla", 32_000, 0).toBuilder().polyline(List.of(new double[]{1, 1})).build();
        RideFamiliarity familiarity = polyline -> polyline.size() == 1 ? 20_000 : 0;
        RoutingChainAdapter adapter = chain(List.of("valhalla"), familiarity,
                engine("valhalla", () -> List.of(direct, familiar)));

        RoutePreview prefer = adapter.calculateRoute(WAYPOINTS, RoutePlanningPreferences.defaults());
        assertThat(prefer.getDistanceM().intValue()).isEqualTo(32_000);
        assertThat(prefer.getFamiliarDistanceM().intValue()).isEqualTo(20_000);
        assertThat(adapter.calculateRoute(WAYPOINTS, RoutePlanningPreferences.defaults().toBuilder()
                .familiarRoadsPreference(RoutePreferenceStrength.STRONG).build()).getDistanceM().intValue())
                .isEqualTo(32_000);
        RoutePreview off = adapter.calculateRoute(WAYPOINTS, RoutePlanningPreferences.defaults().toBuilder()
                .familiarRoadsPreference(RoutePreferenceStrength.OFF).build());
        assertThat(off.getDistanceM().intValue()).isEqualTo(30_000);
        assertThat(off.getFamiliarDistanceM().intValue()).isZero();
    }

    @Test
    void strongPullsFurtherThanPrefer() {
        // direct: 6 km off own roads; detour: 8 km longer but entirely on own roads — PREFER keeps direct, STRONG detours
        RoutePreview direct = route("Valhalla", 30_000, 0);
        RoutePreview familiar = route("Valhalla", 38_000, 0).toBuilder().polyline(List.of(new double[]{1, 1})).build();
        RoutingChainAdapter adapter = chain(List.of("valhalla"), polyline -> polyline.size() == 1 ? 38_000 : 24_000,
                engine("valhalla", () -> List.of(direct, familiar)));

        assertThat(adapter.calculateRoute(WAYPOINTS, RoutePlanningPreferences.defaults()).getDistanceM().intValue())
                .isEqualTo(30_000);
        assertThat(adapter.calculateRoute(WAYPOINTS, RoutePlanningPreferences.defaults().toBuilder()
                .familiarRoadsPreference(RoutePreferenceStrength.STRONG).build()).getDistanceM().intValue())
                .isEqualTo(38_000);
    }

    @Test
    void cycleRoutesWinAModestDetourUnlessOff() {
        RoutePreview direct = route("Valhalla", 30_000, 0).toBuilder().cycleRouteDistanceM(BigDecimal.ZERO).build();
        RoutePreview onRoute = route("Valhalla", 32_000, 0).toBuilder()
                .cycleRouteDistanceM(BigDecimal.valueOf(20_000)).build();
        RoutingChainAdapter adapter = chain(List.of("valhalla"), engine("valhalla", () -> List.of(direct, onRoute)));

        assertThat(adapter.calculateRoute(WAYPOINTS, RoutePlanningPreferences.defaults()).getDistanceM().intValue())
                .isEqualTo(32_000);
        assertThat(adapter.calculateRoute(WAYPOINTS, RoutePlanningPreferences.defaults().toBuilder()
                .cycleRoutePreference(RoutePreferenceStrength.STRONG).build()).getDistanceM().intValue())
                .isEqualTo(32_000);
        assertThat(adapter.calculateRoute(WAYPOINTS, RoutePlanningPreferences.defaults().toBuilder()
                .cycleRoutePreference(RoutePreferenceStrength.OFF).build()).getDistanceM().intValue())
                .isEqualTo(30_000);
    }

    @Test
    void explicitNullPreferencesFallBackToDefaults() throws Exception {
        RoutePlanningPreferences nulls = new ObjectMapper().readValue("""
                {"trafficPreference":null,"surfacePreference":null,"distancePreference":null,"climbPreference":null,
                 "familiarRoadsPreference":null,"cycleRoutePreference":null}""", RoutePlanningPreferences.class);

        assertThat(nulls.getFamiliarRoadsPreference()).isEqualTo(RoutePreferenceStrength.PREFER);
        assertThat(nulls.getCycleRoutePreference()).isEqualTo(RoutePreferenceStrength.PREFER);
        assertThat(nulls.getTrafficPreference()).isEqualTo(TrafficPreference.QUIETER);
        RoutingChainAdapter adapter = chain(List.of("valhalla"), engine("valhalla",
                () -> List.of(route("Valhalla", 1000, 0), route("Valhalla", 1100, 0))));
        assertThat(adapter.calculateRoute(WAYPOINTS, nulls).getDistanceM().intValue()).isEqualTo(1000);
    }

    @Test
    void multiWaypointRoutesAreChosenLegByLeg() {
        double[] a = {50.0, 19.9};
        double[] b = {50.05, 19.95};
        double[] c = {50.1, 20.0};
        List<String> legs = new ArrayList<>();
        RouteEngine engine = new RouteEngine() {
            @Override
            public String name() {
                return "valhalla";
            }

            @Override
            public List<RoutePreview> candidates(List<double[]> waypoints, RoutePlanningPreferences prefs) {
                assertThat(waypoints).hasSize(2);
                synchronized (legs) {
                    legs.add(waypoints.get(0)[0] + "-" + waypoints.get(1)[0]);
                }
                RoutePreview shortLeg = RoutePreview.builder().polyline(List.of(waypoints.get(0), waypoints.get(1)))
                        .distanceM(BigDecimal.valueOf(1000)).elevationGainM(BigDecimal.TEN).estimatedTimeSec(100)
                        .profile("road").unpavedDistanceM(BigDecimal.ZERO).notices(List.of()).build();
                return List.of(shortLeg.toBuilder().distanceM(BigDecimal.valueOf(1500)).profile("road#1").build(), shortLeg);
            }
        };

        RoutePreview preview = chain(List.of("valhalla"), engine).calculateRoute(List.of(a, b, c),
                RoutePlanningPreferences.defaults());

        assertThat(legs).containsExactlyInAnyOrder("50.0-50.05", "50.05-50.1");
        assertThat(preview.getDistanceM().intValue()).isEqualTo(2000);
        assertThat(preview.getElevationGainM().intValue()).isEqualTo(20);
        assertThat(preview.getEstimatedTimeSec()).isEqualTo(200);
        assertThat(preview.getPolyline()).containsExactly(a, b, c);
        assertThat(preview.getProfile()).isEqualTo("road");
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
