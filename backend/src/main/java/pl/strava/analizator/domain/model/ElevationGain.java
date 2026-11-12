package pl.strava.analizator.domain.model;

import java.util.List;

/** Elevation gain of a sampled profile with a hysteresis filter against sensor/DEM noise. */
public final class ElevationGain {

    private ElevationGain() {
    }

    /** @param elevations samples in metres; {@code null} = no data (skipped) */
    public static double filteredAscent(List<Double> elevations, double thresholdM) {
        double gain = 0;
        Double ref = null;
        for (Double value : elevations) {
            if (value == null) {
                continue;
            }
            if (ref == null) {
                ref = value;
            } else if (value - ref >= thresholdM) {
                gain += value - ref;
                ref = value;
            } else if (ref - value >= thresholdM) {
                ref = value;
            }
        }
        return gain;
    }
}
