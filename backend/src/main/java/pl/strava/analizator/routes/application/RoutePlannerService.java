package pl.strava.analizator.routes.application;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.IntStream;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.NotFoundException;
import pl.strava.analizator.domain.geo.Geo;
import pl.strava.analizator.domain.i18n.Lang;
import pl.strava.analizator.elevation.application.ElevationService;
import pl.strava.analizator.routes.domain.PlannedRoute;
import pl.strava.analizator.routes.domain.RoutePlanningPreferences;
import pl.strava.analizator.routes.domain.RoutePreview;
import pl.strava.analizator.routes.domain.RouteWaypoint;
import pl.strava.analizator.routes.domain.port.PlannedRouteRepository;
import pl.strava.analizator.routes.domain.port.RouteRoutingPort;

@Service
@RequiredArgsConstructor
public class RoutePlannerService {

    private static final double BASE_SPEED_KMH = 25.0;
    private static final double GRADIENT_PENALTY_FACTOR = 0.8;
    /** As many as the planner screen takes for its profile, so both give the same climb. */
    private static final int ELEVATION_SAMPLES = 100;

    private final PlannedRouteRepository routeRepository;
    private final RouteRoutingPort routeRoutingPort;
    private final ElevationService elevationService;

    public PlannedRoute createRoute(CreateRouteRequest request) {
        List<RouteWaypoint> waypoints = request.waypoints();
        List<double[]> polyline = request.polyline();

        BigDecimal totalDistance = calculateTotalDistance(polyline);
        List<Double> samples = request.elevations() == null || request.elevations().isEmpty()
                ? lookUpElevations(polyline) : request.elevations();
        BigDecimal[] elevations = calculateElevation(samples);
        int estimatedTime = estimateTime(polyline, samples);
        int estimatedTss = estimateTss(estimatedTime, samples);

        // no id: the entity's UUID is generated on insert; an id set here made save() merge a missing row
        PlannedRoute route = PlannedRoute.builder()
                .name(request.name())
                .description(request.description())
                .waypoints(waypoints)
                .polyline(polyline)
                .totalDistanceM(totalDistance)
                .totalElevationGainM(elevations[0])
                .totalElevationLossM(elevations[1])
                .estimatedTimeSec(estimatedTime)
                .estimatedTss(estimatedTss)
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build();

        return routeRepository.save(route);
    }

    /** Generated routes come without elevations; empty when the terrain data does not answer for every point. */
    private List<Double> lookUpElevations(List<double[]> polyline) {
        if (polyline.size() < 2) return List.of();
        int count = Math.min(ELEVATION_SAMPLES, polyline.size());
        List<double[]> points = IntStream.range(0, count)
                .mapToObj(i -> polyline.get((int) Math.round(i * (polyline.size() - 1d) / (count - 1)))).toList();
        List<Double> elevations = elevationService.lookup(points);
        return elevations.stream().anyMatch(Objects::isNull) ? List.of() : elevations;
    }

    public List<PlannedRoute> listRoutes() {
        return routeRepository.findAll();
    }

    public PlannedRoute getRoute(UUID id) {
        return routeRepository.findById(id)
                .orElseThrow(() -> new RouteNotFoundException(Lang.of("Trasa nie została znaleziona: ", "Route not found: ") + id));
    }

    public RoutePreview previewRoute(List<double[]> waypoints, RoutePlanningPreferences preferences) {
        if (waypoints == null || waypoints.size() < 2) {
            return RoutePreview.builder()
                    .polyline(waypoints == null ? List.of() : new ArrayList<>(waypoints))
                    .distanceM(BigDecimal.ZERO)
                    .elevationGainM(BigDecimal.ZERO)
                    .estimatedTimeSec(0)
                    .estimatedTss(0)
                    .provider("NONE")
                    .profile("manual")
                    .pavedDistanceM(BigDecimal.ZERO)
                    .unpavedDistanceM(BigDecimal.ZERO)
                    .cyclewayDistanceM(BigDecimal.ZERO)
                    .quietDistanceM(BigDecimal.ZERO)
                    .notices(List.of())
                    .build();
        }

        RoutePlanningPreferences effectivePreferences = preferences == null
                ? RoutePlanningPreferences.defaults()
                : preferences;

        RoutePreview preview = routeRoutingPort.calculateRoute(waypoints, effectivePreferences);
        return preview.toBuilder()
                .estimatedTss(estimateTss(
                        preview.getEstimatedTimeSec() == null ? 0 : preview.getEstimatedTimeSec(),
                        preview.getElevationGainM()))
                .build();
    }

    public void deleteRoute(UUID id) {
        routeRepository.deleteById(id);
    }

    public String exportGpx(UUID routeId) {
        PlannedRoute route = getRoute(routeId);
        return generateGpx(route);
    }

    BigDecimal calculateTotalDistance(List<double[]> polyline) {
        double total = 0;
        for (int i = 1; i < polyline.size(); i++) {
            total += Geo.distanceMeters(
                    polyline.get(i - 1)[0], polyline.get(i - 1)[1],
                    polyline.get(i)[0], polyline.get(i)[1]);
        }
        return BigDecimal.valueOf(total).setScale(0, RoundingMode.HALF_UP);
    }

    private BigDecimal[] calculateElevation(List<Double> elevations) {
        if (elevations == null || elevations.size() < 2) {
            return new BigDecimal[]{BigDecimal.ZERO, BigDecimal.ZERO};
        }
        double gain = 0, loss = 0;
        for (int i = 1; i < elevations.size(); i++) {
            double diff = elevations.get(i) - elevations.get(i - 1);
            if (diff > 0) gain += diff;
            else loss += Math.abs(diff);
        }
        return new BigDecimal[]{
                BigDecimal.valueOf(gain).setScale(0, RoundingMode.HALF_UP),
                BigDecimal.valueOf(loss).setScale(0, RoundingMode.HALF_UP)
        };
    }

    int estimateTime(List<double[]> polyline, List<Double> samples) {
        if (polyline.size() < 2) return 0;
        List<Double> elevations = alongPolyline(polyline, samples);
        double totalSeconds = 0;
        for (int i = 1; i < polyline.size(); i++) {
            double dist = Geo.distanceMeters(
                    polyline.get(i - 1)[0], polyline.get(i - 1)[1],
                    polyline.get(i)[0], polyline.get(i)[1]);

            double gradient = 0;
            if (elevations != null && i < elevations.size()) {
                double elevDiff = elevations.get(i) - elevations.get(i - 1);
                if (dist > 0) gradient = (elevDiff / dist) * 100;
            }

            double speedKmh = Math.max(5.0, BASE_SPEED_KMH - gradient * GRADIENT_PENALTY_FACTOR);
            double speedMs = speedKmh / 3.6;
            totalSeconds += dist / speedMs;
        }
        return (int) totalSeconds;
    }

    /**
     * Elevation per polyline point. The page sends ~100 samples spread evenly by distance for a route of
     * thousands of points: paired by index, the first hundred short segments got climbs measured 400 m apart.
     */
    static List<Double> alongPolyline(List<double[]> polyline, List<Double> samples) {
        if (samples == null || samples.size() < 2 || samples.size() == polyline.size()) return samples;
        double[] cumulative = new double[polyline.size()];
        for (int i = 1; i < polyline.size(); i++) {
            cumulative[i] = cumulative[i - 1] + Geo.distanceMeters(polyline.get(i - 1)[0], polyline.get(i - 1)[1],
                    polyline.get(i)[0], polyline.get(i)[1]);
        }
        double total = cumulative[cumulative.length - 1];
        List<Double> result = new java.util.ArrayList<>(polyline.size());
        for (double distance : cumulative) {
            double position = total > 0 ? distance / total * (samples.size() - 1) : 0;
            int low = (int) Math.floor(position);
            int high = Math.min(samples.size() - 1, low + 1);
            result.add(samples.get(low) + (samples.get(high) - samples.get(low)) * (position - low));
        }
        return result;
    }

    /** Rough TSS guess from duration and climbing alone (assumed intensity, no FTP): an estimate, not a measurement. */
    int estimateTss(int timeSec, List<Double> elevations) {
        BigDecimal totalGain = calculateElevation(elevations)[0];
        return estimateTss(timeSec, totalGain);
    }

    int estimateTss(int timeSec, BigDecimal totalGain) {
        double hoursRiding = timeSec / 3600.0;
        double gainPerHour = hoursRiding > 0
                ? (totalGain == null ? 0 : totalGain.doubleValue()) / hoursRiding
                : 0;
        double intensityFactor = Math.min(1.0, 0.65 + gainPerHour / 2000.0);

        return (int) (hoursRiding * intensityFactor * intensityFactor * 100);
    }

    private String generateGpx(PlannedRoute route) {
        StringBuilder sb = new StringBuilder();
        sb.append("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n");
        sb.append("<gpx version=\"1.1\" creator=\"StravaAnalizator\" xmlns=\"http://www.topografix.com/GPX/1/1\">\n");
        sb.append("  <trk>\n");
        sb.append("    <name>").append(escapeXml(route.getName())).append("</name>\n");
        if (route.getDescription() != null) {
            sb.append("    <desc>").append(escapeXml(route.getDescription())).append("</desc>\n");
        }
        sb.append("    <trkseg>\n");
        if (route.getPolyline() != null) {
            for (double[] point : route.getPolyline()) {
                // GPX 1.1 needs its namespace and plain decimals (Double.toString writes 1.0E-4)
                sb.append(String.format(java.util.Locale.ROOT, "      <trkpt lat=\"%.6f\" lon=\"%.6f\"/>%n", point[0], point[1]));
            }
        }
        sb.append("    </trkseg>\n");
        sb.append("  </trk>\n");
        sb.append("</gpx>\n");
        return sb.toString();
    }

    private String escapeXml(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
                .replace("\"", "&quot;").replace("'", "&apos;");
    }

    public record CreateRouteRequest(
            String name,
            String description,
            List<RouteWaypoint> waypoints,
            List<double[]> polyline,
            List<Double> elevations
    ) {}

    public static class RouteNotFoundException extends NotFoundException {
        public RouteNotFoundException(String message) {
            super(message);
        }
    }
}
