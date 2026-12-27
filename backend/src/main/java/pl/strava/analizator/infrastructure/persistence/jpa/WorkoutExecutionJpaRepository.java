package pl.strava.analizator.infrastructure.persistence.jpa;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import pl.strava.analizator.infrastructure.persistence.entity.WorkoutExecutionEntity;

public interface WorkoutExecutionJpaRepository extends JpaRepository<WorkoutExecutionEntity, UUID> {
    Optional<WorkoutExecutionEntity> findByStartIdempotencyKey(String key);
    Optional<WorkoutExecutionEntity> findByFinishIdempotencyKey(String key);
    Optional<WorkoutExecutionEntity> findFirstByTrainingPlanIdOrderByStartedAtDesc(UUID scheduledWorkoutId);

    @Query("select e from WorkoutExecutionEntity e where e.status in ('READY','RUNNING','PAUSED') order by e.startedAt desc limit 1")
    Optional<WorkoutExecutionEntity> findActive();

    @Query("select e from WorkoutExecutionEntity e where e.status in ('COMPLETED','ABORTED') and e.activityId is null order by e.finishedAt")
    List<WorkoutExecutionEntity> findFinishedWithoutActivity();

    boolean existsByActivityId(UUID activityId);

    Optional<WorkoutExecutionEntity> findByActivityId(UUID activityId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(nativeQuery = true, value = """
            UPDATE workout_executions SET device_id = :deviceId, device_name = :deviceName, device_seen_at = :seenAt
            WHERE id = :id AND status IN ('READY','RUNNING','PAUSED')
              AND (:takeover OR device_id IS NULL OR device_id = :deviceId)
            """)
    void claim(UUID id, String deviceId, String deviceName, Instant seenAt, boolean takeover);
}
