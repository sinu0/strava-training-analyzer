package pl.strava.analizator.domain.form;

import java.util.UUID;

/** Model expectation and residual (log units) for one segment effort; {@code null} = no trusted prediction. */
public record EffortForm(
        UUID effortId,
        UUID activityId,
        long segmentId,
        Double expectedSpeedMs,
        Double speedResidual,
        Double expectedPowerW,
        Double powerResidual) {
}
