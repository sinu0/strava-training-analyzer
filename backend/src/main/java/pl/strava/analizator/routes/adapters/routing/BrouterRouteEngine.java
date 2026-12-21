package pl.strava.analizator.routes.adapters.routing;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URI;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import com.fasterxml.jackson.databind.JsonNode;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.routes.domain.RoutePlanningPreferences;
import pl.strava.analizator.routes.domain.RoutePreview;

/** Public BRouter server; opt-in only, because it sends the route points to brouter.de. */
@Component
@RequiredArgsConstructor
class BrouterRouteEngine implements RouteEngine {

    private static final Set<String> PAVED_SURFACES = Set.of(
            "asphalt", "paved", "concrete", "paving_stones", "concrete:lanes", "concrete:plates");
    private static final Set<String> UNPAVED_SURFACES = Set.of(
            "gravel", "fine_gravel", "compacted", "dirt", "ground", "sand", "mud",
            "earth", "grass", "unpaved", "pebblestone", "rock");
    private static final Set<String> QUIET_HIGHWAYS = Set.of(
            "cycleway", "residential", "living_street", "service", "path", "track", "pedestrian", "footway");
    /** Same classes as Valhalla's busy roads, plus their link roads. */
    private static final Set<String> BUSY_HIGHWAYS = Set.of(
            "motorway", "motorway_link", "trunk", "trunk_link", "primary", "primary_link");
    /** Way tags BRouter derives from OSM cycle route relations (international / national / regional / local). */
    private static final Set<String> CYCLE_ROUTE_TAGS = Set.of(
            "route_bicycle_icn", "route_bicycle_ncn", "route_bicycle_rcn", "route_bicycle_lcn",
            "icn", "ncn", "rcn", "lcn");

    private final RestTemplate restTemplate;
    private final RoutingProperties routingProperties;

    @Override
    public String name() {
        return "brouter";
    }

    @Override
    public List<RoutePreview> candidates(List<double[]> waypoints, RoutePlanningPreferences preferences) {
        String profile = resolveBrouterProfile(preferences);
        List<RoutePreview> candidates = new ArrayList<>();

        for (Integer alternativeIndex : resolveAlternativeIndexes(preferences)) {
            URI uri = UriComponentsBuilder.fromHttpUrl(routingProperties.getBrouter().getBaseUrl())
                    .queryParam("lonlats", formatLonLats(waypoints))
                    .queryParam("profile", profile)
                    .queryParam("alternativeidx", alternativeIndex)
                    .queryParam("format", "geojson")
                    .build()
                    .encode()
                    .toUri();

            try {
                candidates.add(parseBrouterResponse(getJson(uri), profile, alternativeIndex));
            } catch (IllegalStateException e) {
                if (alternativeIndex == 0) {
                    throw e;
                }
                // a missing alternative only narrows the choice; the main route is enough
            }
        }

        if (candidates.isEmpty()) {
            throw new IllegalStateException("BRouter did not return any route candidates");
        }
        return candidates;
    }

    private JsonNode getJson(URI uri) {
        try {
            JsonNode root = restTemplate.getForObject(uri, JsonNode.class);
            if (root == null) {
                throw new IllegalStateException("Empty routing response");
            }
            return root;
        } catch (RestClientException e) {
            // no URI in the message: it carries the route points
            throw new IllegalStateException("BRouter HTTP request failed", e);
        }
    }

    private RoutePreview parseBrouterResponse(JsonNode root, String profile, int alternativeIndex) {
        JsonNode feature = root.path("features").path(0);
        if (feature.isMissingNode()) {
            throw new IllegalStateException("BRouter response did not contain a feature");
        }

        JsonNode properties = feature.path("properties");
        List<double[]> polyline = extractPolyline(feature, properties);
        BrouterSurfaceStats surfaceStats = extractSurfaceStats(properties.path("messages"));

        return RoutePreview.builder()
                .polyline(polyline)
                .distanceM(decimal(properties.path("track-length").asDouble(0)))
                .elevationGainM(decimal(properties.path("filtered ascend").asDouble(0)))
                .estimatedTimeSec(properties.path("total-time").asInt(0))
                .estimatedTss(0)
                .provider("BRouter")
                .profile(profile + "#" + alternativeIndex)
                .pavedDistanceM(surfaceStats.pavedDistanceM)
                .unpavedDistanceM(surfaceStats.unpavedDistanceM)
                .cyclewayDistanceM(surfaceStats.cyclewayDistanceM)
                .quietDistanceM(surfaceStats.quietDistanceM)
                .busyRoadDistanceM(surfaceStats.busyRoadDistanceM)
                .cycleRouteDistanceM(surfaceStats.cycleRouteDistanceM)
                .notices(List.of())
                .build();
    }

    private List<double[]> extractPolyline(JsonNode feature, JsonNode properties) {
        List<double[]> polyline = new ArrayList<>();

        for (JsonNode coordinate : feature.path("geometry").path("coordinates")) {
            if (coordinate.size() >= 2) {
                polyline.add(new double[]{coordinate.get(1).asDouble(), coordinate.get(0).asDouble()});
            }
        }

        if (!polyline.isEmpty()) {
            return polyline;
        }

        JsonNode messages = properties.path("messages");
        for (int index = 1; index < messages.size(); index++) {
            JsonNode row = messages.get(index);
            if (row == null || row.size() < 2) {
                continue;
            }
            polyline.add(new double[]{
                    row.get(1).asDouble() / 1_000_000d,
                    row.get(0).asDouble() / 1_000_000d
            });
        }

        return polyline;
    }

    private BrouterSurfaceStats extractSurfaceStats(JsonNode messages) {
        BigDecimal pavedDistanceM = BigDecimal.ZERO;
        BigDecimal unpavedDistanceM = BigDecimal.ZERO;
        BigDecimal cyclewayDistanceM = BigDecimal.ZERO;
        BigDecimal quietDistanceM = BigDecimal.ZERO;
        BigDecimal busyRoadDistanceM = null; // no road rows read → unknown, not 0
        BigDecimal cycleRouteDistanceM = null; // BRouter lists route tags only when present: none seen → unknown

        for (int index = 1; index < messages.size(); index++) {
            JsonNode row = messages.get(index);
            if (row == null || row.size() < 10) {
                continue;
            }

            BigDecimal distance = decimal(row.get(3).asDouble(0));
            if (busyRoadDistanceM == null) {
                busyRoadDistanceM = BigDecimal.ZERO;
            }
            Map<String, String> tags = parseTags(row.get(9).asText(""));
            String surface = tags.get("surface");
            String highway = tags.get("highway");
            String trafficClass = tags.get("estimated_traffic_class");

            if (surface != null && PAVED_SURFACES.contains(surface)) {
                pavedDistanceM = pavedDistanceM.add(distance);
            }
            if (surface != null && UNPAVED_SURFACES.contains(surface)) {
                unpavedDistanceM = unpavedDistanceM.add(distance);
            }
            if (isCycleFriendly(tags)) {
                cyclewayDistanceM = cyclewayDistanceM.add(distance);
            }
            if (isQuietSegment(highway, trafficClass, tags)) {
                quietDistanceM = quietDistanceM.add(distance);
            }
            if (highway != null && BUSY_HIGHWAYS.contains(highway)) {
                busyRoadDistanceM = busyRoadDistanceM.add(distance);
            }
            if (CYCLE_ROUTE_TAGS.stream().anyMatch(tag -> "yes".equals(tags.get(tag)))) {
                cycleRouteDistanceM = (cycleRouteDistanceM == null ? BigDecimal.ZERO : cycleRouteDistanceM).add(distance);
            }
        }

        return new BrouterSurfaceStats(pavedDistanceM, unpavedDistanceM, cyclewayDistanceM, quietDistanceM,
                busyRoadDistanceM, cycleRouteDistanceM);
    }

    private boolean isCycleFriendly(Map<String, String> tags) {
        String highway = tags.get("highway");
        return "cycleway".equals(highway)
                || tags.containsKey("cycleway:left")
                || tags.containsKey("cycleway:right")
                || tags.containsKey("cycleway")
                || "designated".equals(tags.get("bicycle"));
    }

    private boolean isQuietSegment(String highway, String trafficClass, Map<String, String> tags) {
        if (trafficClass != null) {
            try {
                if (Integer.parseInt(trafficClass) <= 2) {
                    return true;
                }
            } catch (NumberFormatException ignored) {
                // ignore malformed traffic class
            }
        }

        return QUIET_HIGHWAYS.contains(highway) || isCycleFriendly(tags);
    }

    private Map<String, String> parseTags(String rawTags) {
        Map<String, String> tags = new LinkedHashMap<>();
        if (rawTags == null || rawTags.isBlank()) {
            return tags;
        }

        for (String token : rawTags.split(" ")) {
            int separatorIndex = token.indexOf('=');
            if (separatorIndex <= 0 || separatorIndex >= token.length() - 1) {
                continue;
            }

            String key = token.substring(0, separatorIndex).trim().toLowerCase(Locale.ROOT);
            String value = token.substring(separatorIndex + 1).trim().toLowerCase(Locale.ROOT);
            if (!key.isEmpty() && !value.isEmpty()) {
                tags.put(key, value);
            }
        }

        return tags;
    }

    private List<Integer> resolveAlternativeIndexes(RoutePlanningPreferences preferences) {
        int candidateCount = routingProperties.getBrouter().getAlternativeCandidates();
        if (candidateCount < 1) {
            return List.of(0);
        }

        boolean needsAlternatives =
                preferences.getDistancePreference() == RoutePlanningPreferences.DistancePreference.LONGER
                        || preferences.getClimbPreference() != RoutePlanningPreferences.ClimbPreference.BALANCED
                        // the profile alone can keep a main road; RoutingChainAdapter scores busy metres among alternatives
                        || preferences.getTrafficPreference() == RoutePlanningPreferences.TrafficPreference.QUIETER;

        if (!needsAlternatives) {
            return List.of(0);
        }

        List<Integer> indexes = new ArrayList<>();
        for (int index = 0; index < candidateCount; index++) {
            indexes.add(index);
        }
        return indexes;
    }

    // HILLIER is handled by scoring the alternatives, not by the profile
    private String resolveBrouterProfile(RoutePlanningPreferences preferences) {
        if (preferences.getDistancePreference() == RoutePlanningPreferences.DistancePreference.SHORTEST) {
            return "shortest";
        }
        if (preferences.getSurfacePreference() == RoutePlanningPreferences.SurfacePreference.GRAVEL) {
            return "gravel";
        }
        if (preferences.getTrafficPreference() == RoutePlanningPreferences.TrafficPreference.QUIETER) {
            return "safety";
        }
        if (preferences.getSurfacePreference() == RoutePlanningPreferences.SurfacePreference.ASPHALT
                || preferences.getTrafficPreference() == RoutePlanningPreferences.TrafficPreference.DIRECT) {
            return "fastbike";
        }
        return "trekking";
    }

    private String formatLonLats(List<double[]> waypoints) {
        return waypoints.stream()
                .map(point -> String.format(Locale.US, "%.6f,%.6f", point[1], point[0]))
                .reduce((left, right) -> left + "|" + right)
                .orElse("");
    }

    private BigDecimal decimal(double value) {
        return BigDecimal.valueOf(value).setScale(0, RoundingMode.HALF_UP);
    }

    private record BrouterSurfaceStats(
            BigDecimal pavedDistanceM,
            BigDecimal unpavedDistanceM,
            BigDecimal cyclewayDistanceM,
            BigDecimal quietDistanceM,
            BigDecimal busyRoadDistanceM,
            BigDecimal cycleRouteDistanceM
    ) {
    }
}
