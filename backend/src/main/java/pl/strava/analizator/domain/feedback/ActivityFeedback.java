package pl.strava.analizator.domain.feedback;

import java.time.Instant;
import java.util.UUID;

/**
 * Subjective rating of one activity: session RPE on Borg's CR-10 scale (required), leg freshness
 * 1-5 (optional, 5 = fresh) and a note. Session load = RPE x minutes (Foster 2001).
 */
public record ActivityFeedback(UUID activityId, int rpe, Integer legs, String note, String source, Instant createdAt,
                               Instant updatedAt) {

    public static final int MIN_RPE = 1;
    public static final int MAX_RPE = 10;
    public static final int MIN_LEGS = 1;
    public static final int MAX_LEGS = 5;

    public ActivityFeedback {
        if (rpe < MIN_RPE || rpe > MAX_RPE) {
            throw new IllegalArgumentException("RPE must be between 1 and 10");
        }
        if (legs != null && (legs < MIN_LEGS || legs > MAX_LEGS)) {
            throw new IllegalArgumentException("Leg freshness must be between 1 and 5");
        }
    }

    /** Session RPE load in arbitrary units; {@code null} when the duration is unknown. */
    public static Double sessionLoad(int rpe, Integer movingTimeSec) {
        return movingTimeSec != null && movingTimeSec > 0 ? rpe * movingTimeSec / 60.0 : null;
    }
}
