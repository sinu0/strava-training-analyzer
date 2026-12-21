package pl.strava.analizator.heatmap.application;

import java.util.List;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.port.RideFamiliarity;

/**
 * {@link RideFamiliarity} over the heatmap. A separate bean: if {@link HeatmapService} implemented the port, its
 * {@code @Async} proxy would become an interface (JDK) proxy and break injection by class.
 */
@Component
@RequiredArgsConstructor
class HeatmapRideFamiliarity implements RideFamiliarity {

    private final HeatmapService heatmapService;

    @Override
    public double familiarMeters(List<double[]> polyline) {
        return heatmapService.familiarMeters(polyline);
    }
}
