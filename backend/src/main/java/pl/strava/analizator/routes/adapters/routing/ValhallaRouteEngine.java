package pl.strava.analizator.routes.adapters.routing;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CancellationException;

import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import lombok.extern.slf4j.Slf4j;
import pl.strava.analizator.application.PolylineCodec;
import pl.strava.analizator.domain.model.ElevationGain;
import pl.strava.analizator.routes.domain.RoutePlanningPreferences;
import pl.strava.analizator.routes.domain.RoutePlanningPreferences.DistancePreference;
import pl.strava.analizator.routes.domain.RoutePlanningPreferences.SurfacePreference;
import pl.strava.analizator.routes.domain.RoutePreview;

/** Local Valhalla {@code /route} (costing bicycle) plus {@code /trace_attributes} for surface statistics. */
@Slf4j
@Component
class ValhallaRouteEngine implements RouteEngine {

    private static final double PRECISION = 1e6;
    /** Valhalla returns -500 where it has no elevation tiles. */
    private static final double NO_ELEVATION = -500;
    /** Calibrated on Kraków test routes: SRTM with 10 m hysteresis ≈ BRouter "filtered ascend"; 5 m overcounts noise. */
    private static final double ASCENT_THRESHOLD_M = 10.0;
    private static final Set<String> PAVED = Set.of("paved_smooth", "paved", "paved_rough");
    private static final Set<String> CYCLE_USES = Set.of("cycleway", "path", "mountain_bike");
    private static final Set<String> QUIET_CLASSES = Set.of("residential", "service_other", "unclassified");
    private static final Set<String> QUIET_USES = Set.of("cycleway", "path", "track", "living_street");
    private static final Set<String> BUSY_CLASSES = Set.of("motorway", "trunk", "primary");
    private static final List<String> EDGE_ATTRIBUTES = List.of("edge.length", "edge.surface", "edge.use",
            "edge.road_class", "edge.cycle_lane", "edge.bicycle_network");

    private final RoutingProperties properties;
    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;

    ValhallaRouteEngine(RoutingProperties properties, RestTemplateBuilder restTemplateBuilder,
                        ObjectMapper objectMapper) {
        this.properties = properties;
        this.restTemplate = restTemplateBuilder
                .connectTimeout(Duration.ofSeconds(5))
                .readTimeout(properties.getValhalla().getTimeout())
                .build();
        this.objectMapper = objectMapper;
    }

    @Override
    public String name() {
        return "valhalla";
    }

    @Override
    public List<RoutePreview> candidates(List<double[]> waypoints, RoutePlanningPreferences prefs) {
        JsonNode json = post("/route", routeRequest(waypoints, prefs));
        String profile = bicycleType(prefs).toLowerCase(Locale.ROOT)
                + (prefs.getDistancePreference() == DistancePreference.SHORTEST ? "-shortest" : "");
        List<RoutePreview> candidates = new ArrayList<>();
        candidates.add(toPreview(json.path("trip"), profile));
        int index = 1;
        for (JsonNode alternate : json.path("alternates")) {
            candidates.add(toPreview(alternate.path("trip"), profile + "#" + index++));
        }
        return candidates;
    }

    private Map<String, Object> routeRequest(List<double[]> waypoints, RoutePlanningPreferences prefs) {
        Map<String, Object> bicycle = new LinkedHashMap<>();
        bicycle.put("bicycle_type", bicycleType(prefs));
        bicycle.put("avoid_bad_surfaces", switch (prefs.getSurfacePreference()) {
            case ASPHALT -> 1.0; // excludes unpaved where any paved way exists
            case BALANCED -> 0.5;
            case GRAVEL -> 0.0;
        });
        double useRoads = switch (prefs.getTrafficPreference()) {
            case QUIETER -> 0.1;
            case BALANCED -> 0.4;
            case DIRECT -> 0.8;
        };
        // above ~0.25 Valhalla's Mountain bike stays on asphalt (measured: 6 km of gravel → 0 km)
        bicycle.put("use_roads", prefs.getSurfacePreference() == SurfacePreference.GRAVEL ? Math.min(useRoads, 0.1) : useRoads);
        bicycle.put("use_hills", switch (prefs.getClimbPreference()) {
            // Valhalla can only avoid hills, never seek them: HILLIER relies on picking the hilliest alternate
            case FLATTER -> 0.0;
            case BALANCED -> 0.5;
            case HILLIER -> 1.0;
        });
        bicycle.put("use_ferry", 0.0);
        if (prefs.getDistancePreference() == DistancePreference.SHORTEST) {
            bicycle.put("shortest", true);
        }

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("locations", waypoints.stream().map(p -> Map.of("lat", p[0], "lon", p[1])).toList());
        body.put("costing", "bicycle");
        body.put("directions_type", "none");
        body.put("shape_format", "polyline6");
        body.put("elevation_interval", 30);
        body.put("costing_options", Map.of("bicycle", bicycle));
        // the costing alone keeps e.g. 14 km of DK94 on a "quieter" route; RoutingChainAdapter picks among alternates
        body.put("alternates", 2);
        return body;
    }

    private static String bicycleType(RoutePlanningPreferences prefs) {
        return switch (prefs.getSurfacePreference()) {
            case ASPHALT -> "Road";
            case BALANCED -> "Hybrid";
            case GRAVEL -> "Mountain"; // Cross barely leaves asphalt (measured on the gravel test route)
        };
    }

    private RoutePreview toPreview(JsonNode trip, String profile) {
        JsonNode legs = trip.path("legs");
        if (!legs.isArray() || legs.isEmpty()) {
            throw new IllegalStateException("Valhalla trip without legs");
        }
        List<double[]> polyline = new ArrayList<>();
        List<Double> elevations = new ArrayList<>();
        for (JsonNode leg : legs) {
            List<double[]> shape = PolylineCodec.decodeToLatLng(leg.path("shape").asText(null), PRECISION);
            // each later leg starts where the previous one ended
            polyline.addAll(polyline.isEmpty() ? shape : shape.subList(Math.min(1, shape.size()), shape.size()));
            leg.path("elevation").forEach(value ->
                    elevations.add(value.isNumber() && value.asDouble() > NO_ELEVATION ? value.asDouble() : null));
        }
        if (polyline.isEmpty()) {
            throw new IllegalStateException("Valhalla trip without shape");
        }
        JsonNode summary = trip.path("summary");
        SurfaceStats stats = surfaceStats(polyline);
        return RoutePreview.builder()
                .polyline(polyline)
                .distanceM(decimal(summary.path("length").asDouble(0) * 1000))
                .elevationGainM(decimal(ElevationGain.filteredAscent(elevations, ASCENT_THRESHOLD_M)))
                .estimatedTimeSec((int) Math.round(summary.path("time").asDouble(0)))
                .estimatedTss(0)
                .provider("Valhalla")
                .profile(profile)
                .pavedDistanceM(stats == null ? null : stats.paved())
                .unpavedDistanceM(stats == null ? null : stats.unpaved())
                .cyclewayDistanceM(stats == null ? null : stats.cycleway())
                .quietDistanceM(stats == null ? null : stats.quiet())
                .busyRoadDistanceM(stats == null ? null : stats.busy())
                .cycleRouteDistanceM(stats == null ? null : stats.cycleRoute())
                .notices(List.of())
                .build();
    }

    /** @return surface statistics, or {@code null} when Valhalla cannot walk the shape (the route stays usable) */
    private SurfaceStats surfaceStats(List<double[]> polyline) {
        JsonNode json;
        try {
            json = post("/trace_attributes", Map.of(
                    "encoded_polyline", PolylineCodec.encodeLatLng(polyline, PRECISION),
                    "shape_match", "walk_or_snap", // edge_walk fails (443) on routes through intermediate waypoints
                    "costing", "bicycle",
                    "filters", Map.of("attributes", EDGE_ATTRIBUTES, "action", "include")));
        } catch (RuntimeException e) {
            log.debug("Valhalla trace_attributes failed: {}", e.getClass().getSimpleName());
            return null;
        }
        double paved = 0;
        double unpaved = 0;
        double cycleway = 0;
        double quiet = 0;
        double busy = 0;
        double cycleRoute = 0;
        for (JsonNode edge : json.path("edges")) {
            double meters = edge.path("length").asDouble(0) * 1000;
            String use = edge.path("use").asText("");
            String cycleLane = edge.path("cycle_lane").asText("none");
            if (PAVED.contains(edge.path("surface").asText(""))) {
                paved += meters;
            } else {
                unpaved += meters;
            }
            if (CYCLE_USES.contains(use) || !"none".equals(cycleLane) || edge.path("bicycle_network").asInt(0) > 0) {
                cycleway += meters;
            }
            if (QUIET_CLASSES.contains(edge.path("road_class").asText("")) || QUIET_USES.contains(use)) {
                quiet += meters;
            }
            if (BUSY_CLASSES.contains(edge.path("road_class").asText(""))) {
                busy += meters;
            }
            if (edge.path("bicycle_network").asInt(0) > 0) { // bitmask of national/regional/local/mountain routes
                cycleRoute += meters;
            }
        }
        return new SurfaceStats(decimal(paved), decimal(unpaved), decimal(cycleway), decimal(quiet), decimal(busy),
                decimal(cycleRoute));
    }

    private JsonNode post(String path, Map<String, Object> body) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        String response;
        try {
            response = restTemplate.postForObject(properties.getValhalla().getBaseUrl() + path,
                    new HttpEntity<>(objectMapper.writeValueAsString(body), headers), String.class);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Cannot serialize Valhalla request", e);
        } catch (RestClientException | CancellationException e) {
            // the JDK client may surface a read timeout as an unwrapped CancellationException
            throw new IllegalStateException("Valhalla " + path + " failed", e);
        }
        try {
            return objectMapper.readTree(response);
        } catch (JsonProcessingException | IllegalArgumentException e) {
            throw new IllegalStateException("Valhalla " + path + " returned invalid JSON", e);
        }
    }

    private static BigDecimal decimal(double value) {
        return BigDecimal.valueOf(value).setScale(0, RoundingMode.HALF_UP);
    }

    private record SurfaceStats(BigDecimal paved, BigDecimal unpaved, BigDecimal cycleway, BigDecimal quiet,
                                BigDecimal busy, BigDecimal cycleRoute) {
    }
}
