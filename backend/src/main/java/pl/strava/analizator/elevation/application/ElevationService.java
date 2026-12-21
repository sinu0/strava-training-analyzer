package pl.strava.analizator.elevation.application;

import java.util.List;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.elevation.domain.port.ElevationLookupPort;

@Service
@RequiredArgsConstructor
public class ElevationService {

    static final int MAX_POINTS = 500;

    private final ElevationLookupPort elevationLookupPort;

    public List<Double> lookup(List<double[]> latLngPoints) {
        if (latLngPoints == null || latLngPoints.isEmpty() || latLngPoints.size() > MAX_POINTS) {
            throw new IllegalArgumentException("Elevation lookup needs 1.." + MAX_POINTS + " points");
        }
        for (double[] point : latLngPoints) {
            // !(a <= x) also rejects NaN
            if (point == null || point.length != 2 || !(Math.abs(point[0]) <= 90) || !(Math.abs(point[1]) <= 180)) {
                throw new IllegalArgumentException("Each point must be [lat, lng] with lat in [-90, 90], lng in [-180, 180]");
            }
        }
        return elevationLookupPort.lookup(latLngPoints);
    }
}
