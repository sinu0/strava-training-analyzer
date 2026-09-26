package pl.strava.analizator.domain.form;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Model residuals of one segment effort in log units ({@code log(actual) - log(expected)}),
 * so {@code 0.03} means roughly 3% better than expected. {@code null} = no trusted prediction.
 */
public record EffortResidual(
        UUID effortId,
        UUID activityId,
        LocalDate date,
        Double speedResidual,
        Double powerResidual,
        int segmentPriorCount) {
}
