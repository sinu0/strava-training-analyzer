package pl.strava.analizator.domain.form;

import java.time.LocalDate;

/** Form of one athlete day, aggregated from its rides (same units as {@link ActivityFormScore}). */
public record DailyFormScore(
        LocalDate date,
        Double formIndex,
        Double trend,
        Double deviation,
        Double zScore,
        FormClass formClass,
        double confidence,
        int activityCount,
        int effortCount) {
}
