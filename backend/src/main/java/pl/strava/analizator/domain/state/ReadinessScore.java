package pl.strava.analizator.domain.state;

/** Load-based readiness (0-100) from CTL/ATL/TSB; health and check-in adjustments are applied by callers. */
public final class ReadinessScore {
    private ReadinessScore() {
    }

    /** Unrounded score, stored as the daily "readiness" metric. */
    public static double raw(double ctl, double atl, double tsb) {
        double tsbScore = Math.max(0, Math.min(60, (tsb + 30) * 2));
        double fitnessBonus = Math.min(25, ctl * 0.5);
        double fatiguePenalty = 0;
        if (ctl > 0 && atl > ctl * 1.3) {
            fatiguePenalty = Math.min(15, (atl - ctl) * 0.5);
        }
        return Math.max(0, Math.min(100, tsbScore + fitnessBonus - fatiguePenalty));
    }

    public static int rounded(double ctl, double atl, double tsb) {
        return (int) Math.round(raw(ctl, atl, tsb));
    }
}
