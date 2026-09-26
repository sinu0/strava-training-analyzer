package pl.strava.analizator.domain.form;

import java.util.List;
import java.util.Map;

/**
 * Validity diagnostics of the day-form index, recomputed after every training run. Nothing here is
 * used to score days; it tells whether the index measures a real, persistent state.
 */
public record FormValidationReport(
        FormSplitHalf splitHalf,
        List<FormPersistence> persistence,
        List<FormRestDays> restDays,
        FormCorrelation tsb,
        FormCorrelation atl,
        FormCorrelation speedPowerAgreement,
        Map<String, Long> dayClasses) {

    /** Odd vs even efforts of the same ride; Spearman-Brown corrects to full length. */
    public record FormSplitHalf(int rides, Double correlation, Double spearmanBrown) {
    }

    /** FormCorrelation of a ride's deviation with the next ride's, by days between them. */
    public record FormPersistence(int gapFromDays, int gapToDays, Double correlation, int pairs) {
    }

    /** Mean deviation (percent) by days since the previous activity of any sport. */
    public record FormRestDays(int fromDays, int toDays, Double meanDeviationPct, int days) {
    }

    public record FormCorrelation(Double correlation, int n) {
    }
}
