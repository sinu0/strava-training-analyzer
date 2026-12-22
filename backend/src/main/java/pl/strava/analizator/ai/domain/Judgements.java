package pl.strava.analizator.ai.domain;

/** Verdicts computed here so the model only words them: small models compare numbers wrongly. Null in, null out. */
public final class Judgements {

    private static final double UNEVEN_VI = 1.3;
    private static final double RECOVERY_IF = 0.65;

    private Judgements() {
    }

    public static String freshness(Double tsb) {
        if (tsb == null) return null;
        if (tsb >= 5) return "świeżość";
        if (tsb >= -10) return "równowaga";
        return tsb >= -25 ? "zmęczenie" : "duże zmęczenie";
    }

    /** Within 20 % of the usual value counts as usual. */
    public static String againstUsual(Double value, Double usual) {
        if (value == null || usual == null || usual <= 0) return null;
        double ratio = value / usual;
        if (ratio > 1.2) return "więcej niż zwykle";
        return ratio < 0.8 ? "mniej niż zwykle" : "tyle co zwykle";
    }

    public static String intensity(Double intensityFactor) {
        if (intensityFactor == null) return null;
        if (intensityFactor < RECOVERY_IF) return "lekka";
        if (intensityFactor < 0.85) return "umiarkowana";
        return intensityFactor < 1 ? "ciężka" : "bardzo ciężka";
    }

    /** Drift of heart rate against power says nothing on uneven or recovery rides, or when it is negative. */
    public static Double meaningfulDecoupling(Double percent, Double intensityFactor, Double variabilityIndex) {
        boolean meaningless = percent == null || percent < 0
                || intensityFactor != null && intensityFactor < RECOVERY_IF
                || variabilityIndex != null && variabilityIndex > UNEVEN_VI;
        return meaningless ? null : percent;
    }

    public static String endurance(Double decouplingPercent) {
        if (decouplingPercent == null) return null;
        if (decouplingPercent <= 5) return "dobra";
        return decouplingPercent <= 10 ? "umiarkowana" : "słaba";
    }
}
