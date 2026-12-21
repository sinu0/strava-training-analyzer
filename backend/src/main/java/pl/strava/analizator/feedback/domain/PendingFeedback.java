package pl.strava.analizator.feedback.domain;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

/** An activity that still needs its RPE. */
public record PendingFeedback(UUID activityId, String name, String sportType, OffsetDateTime startedAt,
                              Integer movingTimeSec, BigDecimal distanceM, Integer workoutRpe) {
}
