package pl.strava.analizator.infrastructure.routing;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

import org.springframework.stereotype.Component;

import lombok.extern.slf4j.Slf4j;
import pl.strava.analizator.domain.model.RoutePlanningPreferences;
import pl.strava.analizator.domain.model.RoutePreview;
import pl.strava.analizator.domain.port.RouteRoutingPort;

/** Tries the engines from {@code routing.engines} in order; a straight line is the last resort. */
@Slf4j
@Component
public class RoutingChainAdapter implements RouteRoutingPort {

    private static final double UNPAVED_MIN_M = 500;
    private static final double UNPAVED_MIN_SHARE = 0.03;

    private final List<RouteEngine> engines;

    RoutingChainAdapter(List<RouteEngine> availableEngines, RoutingProperties properties) {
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

    private RoutePreview selectCandidate(List<RoutePreview> candidates, RoutePlanningPreferences preferences) {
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

        return score;
    }
}
