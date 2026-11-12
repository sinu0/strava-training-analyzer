package pl.strava.analizator.infrastructure.routing;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

import org.springframework.stereotype.Component;

import lombok.extern.slf4j.Slf4j;
import pl.strava.analizator.domain.model.RoutePlanningPreferences;
import pl.strava.analizator.domain.model.RoutePlanningPreferences.RoutePreferenceStrength;
import pl.strava.analizator.domain.model.RoutePreview;
import pl.strava.analizator.domain.port.RideFamiliarity;
import pl.strava.analizator.domain.port.RouteRoutingPort;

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
            List<RoutePreview> candidates;
            try {
                candidates = engine.candidates(waypoints, preferences);
            } catch (RuntimeException e) {
                // only the engine and the exception class: messages and URLs may carry the route points (home)
                log.warn("Routing engine {} failed ({}), trying the next one", engine.name(), e.getClass().getSimpleName());
                notices.add(RoutePreview.NOTICE_ENGINE_FALLBACK);
                continue;
            }
            RoutePreview selected = selectCandidate(candidates, preferences);
            if (hasNotableUnpaved(selected)) {
                notices.add(RoutePreview.NOTICE_UNPAVED_SECTIONS);
            }
            return selected.toBuilder().notices(List.copyOf(notices)).build();
        }
        notices.add(RoutePreview.NOTICE_STRAIGHT_LINE);
        return buildStraightLinePreview(waypoints, List.copyOf(notices));
    }

    private static boolean hasNotableUnpaved(RoutePreview preview) {
        if (preview.getUnpavedDistanceM() == null) {
            return false;
        }
        double distance = preview.getDistanceM() == null ? 0 : preview.getDistanceM().doubleValue();
        return preview.getUnpavedDistanceM().doubleValue() >= Math.max(UNPAVED_MIN_M, UNPAVED_MIN_SHARE * distance);
    }

    private RoutePreview buildStraightLinePreview(List<double[]> waypoints, List<String> notices) {
        return RoutePreview.builder()
                .polyline(new ArrayList<>(waypoints))
                .distanceM(BigDecimal.ZERO)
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

        // 1 km of own road / signed cycle route is worth ~1 km (PREFER) or ~3 km (STRONG) of detour
        score -= candidate.getFamiliarDistanceM().doubleValue() * bonusPerMeter(preferences.getFamiliarRoadsPreference());
        double cycleRoute = candidate.getCycleRouteDistanceM() == null ? 0 : candidate.getCycleRouteDistanceM().doubleValue();
        score -= cycleRoute * bonusPerMeter(preferences.getCycleRoutePreference());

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
