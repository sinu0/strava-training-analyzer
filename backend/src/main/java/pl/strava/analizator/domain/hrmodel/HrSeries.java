package pl.strava.analizator.domain.hrmodel;

import java.time.LocalDate;
import java.util.UUID;

/**
 * A ride resampled for the heart-rate model: equal time bins of mean power and heart rate, a usable
 * flag (moving, past the HR lag after a restart, no rejected sample) and cumulative work in kJ.
 */
public record HrSeries(UUID activityId, LocalDate date, double stepSec, double[] power, double[] heartRate,
                       boolean[] usable, double[] kilojoules, Double temperatureC, double weight) {

    public int usableSamples() {
        int count = 0;
        for (boolean value : usable) {
            if (value) {
                count++;
            }
        }
        return count;
    }
}
