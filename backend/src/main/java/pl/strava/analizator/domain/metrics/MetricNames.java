package pl.strava.analizator.domain.metrics;

/** Names under which metrics are stored (activity and daily metric tables). */
public final class MetricNames {

    public static final String POWER_CURVE = "power_curve";
    public static final String TIME_IN_ZONES = "time_in_zones";
    public static final String TSS = "training_stress_score";
    public static final String HR_TSS = "hr_training_stress_score";
    public static final String CTL = "ctl";
    public static final String ATL = "atl";
    public static final String TSB = "tsb";
    /**
     * Daily log of the profile FTP (the athlete's own value). Rows named "ftp" were power-curve
     * estimates and are no longer read (DECISIONS "FTP over time").
     */
    public static final String FTP = "profile_ftp";
    /** Today's power-curve FTP estimate: a suggestion only, never used for TSS or the FTP series. */
    public static final String ESTIMATED_FTP = "estimated_ftp";

    private MetricNames() {
    }
}
