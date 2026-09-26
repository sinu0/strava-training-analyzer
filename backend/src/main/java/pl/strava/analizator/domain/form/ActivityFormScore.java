package pl.strava.analizator.domain.form;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Form of one ride. {@code formIndex}, {@code trend} and {@code deviation} are in log units
 * (0.02 ≈ 2% better than expected); {@code null} when there is not enough data.
 */
public record ActivityFormScore(
        UUID activityId,
        LocalDate date,
        Double formIndex,
        Double trend,
        Double deviation,
        Double zScore,
        FormClass formClass,
        double confidence,
        double weight,
        int effortCount) {
}
