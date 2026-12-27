package pl.strava.analizator.domain.port;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import pl.strava.analizator.domain.model.WorkoutExecution;

public interface WorkoutExecutionRepository {
    Optional<WorkoutExecution> findById(UUID id);
    Optional<WorkoutExecution> findByStartIdempotencyKey(String key);
    Optional<WorkoutExecution> findByFinishIdempotencyKey(String key);
    Optional<WorkoutExecution> findActive();
    Optional<WorkoutExecution> findLatestByScheduledWorkoutId(UUID id);
    /** Completed or aborted runs not linked to a ride yet (an aborted run still was a ride). */
    List<WorkoutExecution> findFinishedWithoutActivity();
    boolean isActivityLinked(UUID activityId);
    Optional<WorkoutExecution> findByActivityId(UUID activityId);
    /** Marks the device as holding an unfinished workout; without {@code takeover} only when no other device holds it. */
    void claim(UUID id, String deviceId, String deviceName, Instant seenAt, boolean takeover);
    WorkoutExecution save(WorkoutExecution execution);
}
