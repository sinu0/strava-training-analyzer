package pl.strava.analizator.domain.form;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Model residuals of one segment effort in log units ({@code log(actual) - log(expected)}),
 * so {@code 0.03} means roughly 3% better than expected. {@code null} = no trusted prediction.
 * {@code powerTrustWeight} scales the power residual by sensor trust (1 trusted, 0.5 suspect).
 */
public record EffortResidual(
        UUID effortId,
        UUID activityId,
        LocalDate date,
        Double speedResidual,
        Double powerResidual,
        int segmentPriorCount,
        int durationSec,
        double powerTrustWeight) {

    static final int DEFAULT_DURATION_SEC = 300;

    public EffortResidual(UUID effortId, UUID activityId, LocalDate date, Double speedResidual, Double powerResidual,
                          int segmentPriorCount) {
        this(effortId, activityId, date, speedResidual, powerResidual, segmentPriorCount, DEFAULT_DURATION_SEC, 1.0);
    }
}
