package pl.strava.analizator.domain.form;

import java.util.List;
import java.util.Map;

/**
 * Validity diagnostics of the day-form index, recomputed after every training run. Nothing here is
 * used to score days; it tells whether the index measures a real, persistent state.
 */
public record FormValidationReport(
        Reliability splitHalf,
        List<Persistence> persistence,
        List<RestDays> restDays,
        Correlation tsb,
        Correlation atl,
        Correlation speedPowerAgreement,
        Map<String, Long> dayClasses) {

    /** Odd vs even efforts of the same ride; Spearman-Brown corrects to full length. */
    public record Reliability(int rides, Double correlation, Double spearmanBrown) {
    }

    /** Correlation of a ride's deviation with the next ride's, by days between them. */
    public record Persistence(int gapFromDays, int gapToDays, Double correlation, int pairs) {
    }

    /** Mean deviation (percent) by days since the previous activity of any sport. */
    public record RestDays(int fromDays, int toDays, Double meanDeviationPct, int days) {
    }

    public record Correlation(Double correlation, int n) {
    }
}
