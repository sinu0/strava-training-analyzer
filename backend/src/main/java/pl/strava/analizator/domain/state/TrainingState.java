package pl.strava.analizator.domain.state;

/** Training status from combined physiological and perceptual signals (see {@link TrainingStateAssessor}). */
public enum TrainingState {
    /** Lower heart rate at the same power with normal effort perception and no drop in performance. */
    POSITIVE_ADAPTATION,
    /** Lower heart rate at the same power but sessions feel harder: typical of functional overreaching. */
    OVERREACHING_SUSPECTED,
    /** Higher heart rate at the same power with worse performance or perception: acute fatigue, illness or heat. */
    ACUTE_FATIGUE,
    /** Lower heart rate at the same power without RPE to tell adaptation from overreaching. */
    LOWER_HR_UNCONFIRMED,
    NEUTRAL,
    UNKNOWN
}
