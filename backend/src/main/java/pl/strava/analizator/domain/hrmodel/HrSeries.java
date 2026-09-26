package pl.strava.analizator.domain.hrmodel;

import java.time.LocalDate;
import java.util.UUID;

/**
 * A ride resampled for the heart-rate model: equal time bins of mean power and heart rate, a usable
 * flag (moving, past the HR lag after a restart, no rejected sample), cumulative work in kJ and the
 * bins where the recording restarted after a stop ({@code breaks}: only there may the power kernel reset).
 * {@code indoor} rides (trainer) get their own HR offset in the model.
 */
public record HrSeries(UUID activityId, LocalDate date, double stepSec, double[] power, double[] heartRate,
                       boolean[] usable, double[] kilojoules, Double temperatureC, double weight, boolean[] breaks,
                       boolean indoor) {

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
