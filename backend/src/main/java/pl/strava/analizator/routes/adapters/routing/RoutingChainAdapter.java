package pl.strava.analizator.routes.adapters.routing;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.IntStream;

import org.springframework.stereotype.Component;

import lombok.extern.slf4j.Slf4j;
import pl.strava.analizator.domain.geo.Geo;
import pl.strava.analizator.routes.domain.RoutePlanningPreferences;
import pl.strava.analizator.routes.domain.RoutePlanningPreferences.RoutePreferenceStrength;
import pl.strava.analizator.routes.domain.RoutePreview;
import pl.strava.analizator.domain.port.RideFamiliarity;
import pl.strava.analizator.routes.domain.port.RouteRoutingPort;

/** Tries the engines from {@code routing.engines} in order; a straight line is the last resort. */
@Slf4j
@Component
public class RoutingChainAdapter implements RouteRoutingPort {

    private static final double UNPAVED_MIN_M = 500;
    private static final double UNPAVED_MIN_SHARE = 0.03;

    private final List<RouteEngine> engines;
    private final RideFamiliarity familiarity;

    RoutingChainAdapter(List<RouteEngine> availableEngines, RoutingProperties properties, RideFamiliarity familiarity) {
        this.familiarity = familiarity;
        this.engines = properties.getEngines().stream()
                .map(String::trim)
                .map(name -> availableEngines.stream()
                        .filter(engine -> engine.name().equalsIgnoreCase(name))
                        .findFirst()
                        .orElseThrow(() -> new IllegalStateException("Unknown routing engine '" + name
                                + "' in ROUTING_ENGINES; known: "
                                + availableEngines.stream().map(RouteEngine::name).toList())))
                .toList();
    }

    @Override
    public RoutePreview calculateRoute(List<double[]> waypoints, RoutePlanningPreferences preferences) {
        Set<String> notices = new LinkedHashSet<>();
        for (RouteEngine engine : engines) {
            RoutePreview selected;
            try {
                selected = route(engine, waypoints, preferences);
            } catch (RuntimeException e) {
                // only the engine and the exception class: messages and URLs may carry the route points (home)
                log.warn("Routing engine {} failed ({}), trying the next one", engine.name(), e.getClass().getSimpleName());
                notices.add(RoutePreview.NOTICE_ENGINE_FALLBACK);
                continue;
            }
            if (hasNotableUnpaved(selected)) {
                notices.add(RoutePreview.NOTICE_UNPAVED_SECTIONS);
            }
            return selected.toBuilder().notices(List.copyOf(notices)).build();
        }
        notices.add(RoutePreview.NOTICE_STRAIGHT_LINE);
        return buildStraightLinePreview(waypoints, List.copyOf(notices));
    }

    /**
     * Valhalla returns alternates only for two locations, so a multi-waypoint route is chosen leg by leg; every score
     * term is additive, hence the best legs make the best route. Legs run in parallel (Valhalla serves several threads).
     */
    private RoutePreview route(RouteEngine engine, List<double[]> waypoints, RoutePlanningPreferences preferences) {
        if (waypoints.size() <= 2) {
            return selectCandidate(engine.candidates(waypoints, preferences), preferences);
        }
        List<RoutePreview> legs = IntStream.range(0, waypoints.size() - 1).parallel()
                .mapToObj(i -> selectCandidate(engine.candidates(List.of(waypoints.get(i), waypoints.get(i + 1)),
                        preferences), preferences))
                .toList();
        return mergeLegs(legs);
    }

    static RoutePreview mergeLegs(List<RoutePreview> legs) {
        List<double[]> polyline = new ArrayList<>();
        for (RoutePreview leg : legs) {
            List<double[]> shape = leg.getPolyline();
            polyline.addAll(polyline.isEmpty() ? shape : shape.subList(Math.min(1, shape.size()), shape.size()));
        }
        RoutePreview first = legs.get(0);
        return first.toBuilder()
                .polyline(polyline)
                .distanceM(sum(legs, RoutePreview::getDistanceM))
                .elevationGainM(sum(legs, RoutePreview::getElevationGainM))
                .estimatedTimeSec(legs.stream().mapToInt(l -> l.getEstimatedTimeSec() == null ? 0 : l.getEstimatedTimeSec()).sum())
                .profile(first.getProfile() == null ? null : first.getProfile().replaceAll("#\\d+$", ""))
                .pavedDistanceM(sum(legs, RoutePreview::getPavedDistanceM))
                .unpavedDistanceM(sum(legs, RoutePreview::getUnpavedDistanceM))
                .cyclewayDistanceM(sum(legs, RoutePreview::getCyclewayDistanceM))
                .quietDistanceM(sum(legs, RoutePreview::getQuietDistanceM))
                .busyRoadDistanceM(sum(legs, RoutePreview::getBusyRoadDistanceM))
                .familiarDistanceM(sum(legs, RoutePreview::getFamiliarDistanceM))
                .cycleRouteDistanceM(sum(legs, RoutePreview::getCycleRouteDistanceM))
                .build();
    }

    /** @return the sum, or null when any leg does not know the value */
    private static BigDecimal sum(List<RoutePreview> legs, Function<RoutePreview, BigDecimal> field) {
        BigDecimal total = BigDecimal.ZERO;
        for (RoutePreview leg : legs) {
            BigDecimal value = field.apply(leg);
            if (value == null) {
                return null;
            }
            total = total.add(value);
        }
        return total;
    }

    private static boolean hasNotableUnpaved(RoutePreview preview) {
        if (preview.getUnpavedDistanceM() == null) {
            return false;
        }
        double distance = preview.getDistanceM() == null ? 0 : preview.getDistanceM().doubleValue();
        return preview.getUnpavedDistanceM().doubleValue() >= Math.max(UNPAVED_MIN_M, UNPAVED_MIN_SHARE * distance);
    }

    private RoutePreview buildStraightLinePreview(List<double[]> waypoints, List<String> notices) {
        // as the crow flies: a lower bound of the ride, better than 0 km in the planner
        double distance = 0;
        for (int i = 1; i < waypoints.size(); i++) {
            distance += Geo.distanceMeters(waypoints.get(i - 1)[0], waypoints.get(i - 1)[1], waypoints.get(i)[0], waypoints.get(i)[1]);
        }
        return RoutePreview.builder()
                .polyline(new ArrayList<>(waypoints))
                .distanceM(BigDecimal.valueOf(Math.round(distance)))
                .elevationGainM(BigDecimal.ZERO)
                .estimatedTimeSec(0)
                .estimatedTss(0)
                .provider("MANUAL")
                .profile("straight-line")
                .pavedDistanceM(null)
                .unpavedDistanceM(null)
                .cyclewayDistanceM(null)
                .quietDistanceM(null)
                .notices(notices)
                .build();
    }

    private RoutePreview selectCandidate(List<RoutePreview> engineCandidates, RoutePlanningPreferences preferences) {
        // computed once per candidate: it is both a score term and a stat shown in the planner
        List<RoutePreview> candidates = engineCandidates.stream()
                .map(c -> c.toBuilder().familiarDistanceM(BigDecimal.valueOf(
                        Math.round(familiarity.familiarMeters(c.getPolyline())))).build())
                .toList();
        RoutePreview best = candidates.get(0);
        double bestScore = scoreCandidate(best, preferences);

        for (int index = 1; index < candidates.size(); index++) {
            RoutePreview candidate = candidates.get(index);
            double score = scoreCandidate(candidate, preferences);
            if (score < bestScore) {
                best = candidate;
                bestScore = score;
            }
        }

        return best;
    }

    private double scoreCandidate(RoutePreview candidate, RoutePlanningPreferences preferences) {
        double score = 0;
        double distance = candidate.getDistanceM() == null ? 0 : candidate.getDistanceM().doubleValue();
        double elevationGain = candidate.getElevationGainM() == null ? 0 : candidate.getElevationGainM().doubleValue();

        switch (preferences.getDistancePreference()) {
            case SHORTEST -> score += distance;
            case LONGER -> score -= distance;
            case BALANCED -> score += distance * 0.05;
        }

        switch (preferences.getClimbPreference()) {
            case FLATTER -> score += elevationGain * 2;
            case HILLIER -> score -= elevationGain * 2;
            case BALANCED -> score += elevationGain * 0.1;
        }

        // weights in "metres of detour" at the BALANCED distance weight 0.05/m: QUIETER trades 1 km of a national road
        // for ~3 km of detour, ASPHALT 1 km of gravel for ~5 km, GRAVEL seeks 1 km of gravel for ~1 km of detour
        double busy = candidate.getBusyRoadDistanceM() == null ? 0 : candidate.getBusyRoadDistanceM().doubleValue();
        switch (preferences.getTrafficPreference()) {
            case QUIETER -> score += busy * 0.15;
            case BALANCED -> score += busy * 0.05;
            case DIRECT -> { }
        }

        double unpaved = candidate.getUnpavedDistanceM() == null ? 0 : candidate.getUnpavedDistanceM().doubleValue();
        switch (preferences.getSurfacePreference()) {
            case ASPHALT -> score += unpaved * 0.25;
            case GRAVEL -> score -= unpaved * 0.05;
            case BALANCED -> { }
        }

        // 1 km off own roads / signed cycle routes costs ~1 km (PREFER) or ~3 km (STRONG) of detour; penalising the
        // rest (not rewarding the matched metres) keeps a longer route from scoring better just for being longer
        double familiar = candidate.getFamiliarDistanceM() == null ? 0 : candidate.getFamiliarDistanceM().doubleValue();
        score += Math.max(0, distance - familiar) * bonusPerMeter(preferences.getFamiliarRoadsPreference());
        double cycleRoute = candidate.getCycleRouteDistanceM() == null ? 0 : candidate.getCycleRouteDistanceM().doubleValue();
        score += Math.max(0, distance - cycleRoute) * bonusPerMeter(preferences.getCycleRoutePreference());

        return score;
    }

    private static double bonusPerMeter(RoutePreferenceStrength strength) {
        return switch (strength) {
            case OFF -> 0;
            case PREFER -> 0.05;
            case STRONG -> 0.15;
        };
    }
}
