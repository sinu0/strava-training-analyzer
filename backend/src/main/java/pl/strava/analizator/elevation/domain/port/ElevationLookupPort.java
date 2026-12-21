package pl.strava.analizator.elevation.domain.port;

import java.util.List;

public interface ElevationLookupPort {

    /**
     * @param latLngPoints {@code [lat, lng]} pairs
     * @return elevation in metres per point, same size as the input; {@code null} element = no data
     */
    List<Double> lookup(List<double[]> latLngPoints);
}
