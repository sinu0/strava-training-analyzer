package pl.strava.analizator.feedback.domain.port;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import pl.strava.analizator.feedback.domain.ActivityFeedback;
import pl.strava.analizator.feedback.domain.PendingFeedback;

public interface ActivityFeedbackRepository {

    Optional<ActivityFeedback> find(UUID activityId);

    List<ActivityFeedback> findAll();

    ActivityFeedback save(ActivityFeedback feedback);

    /** Activities started at or after {@code from} without feedback, oldest first. */
    List<PendingFeedback> findPending(OffsetDateTime from, int limit);

    Optional<LocalDate> findRequiredFrom();

    void saveRequiredFrom(LocalDate date);

    /** Session RPE load per activity for activities started in [from, to). */
    Map<UUID, Double> findSessionLoads(OffsetDateTime from, OffsetDateTime to);
}
