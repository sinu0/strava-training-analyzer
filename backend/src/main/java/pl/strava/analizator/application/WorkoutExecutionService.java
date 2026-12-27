package pl.strava.analizator.application;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import pl.strava.analizator.application.dto.WorkoutExecutionEventRequest;
import pl.strava.analizator.domain.i18n.Lang;
import pl.strava.analizator.domain.model.TrainingPlan;
import pl.strava.analizator.domain.model.TrainingPlanStatus;
import pl.strava.analizator.domain.model.WorkoutExecution;
import pl.strava.analizator.domain.model.WorkoutExecutionEvent;
import pl.strava.analizator.domain.model.WorkoutExecutionStatus;
import pl.strava.analizator.domain.port.TrainingPlanRepository;
import pl.strava.analizator.domain.port.WorkoutExecutionEventRepository;
import pl.strava.analizator.domain.port.WorkoutExecutionRepository;
import pl.strava.analizator.domain.workout.WorkoutRunner;
import pl.strava.analizator.domain.workout.WorkoutStepExpander;

@Slf4j
@Service
@RequiredArgsConstructor
public class WorkoutExecutionService {
    private static final String COMPLIANCE_VERSION = pl.strava.analizator.domain.workout.WorkoutComplianceEvaluator.VERSION;

    private final WorkoutExecutionRepository executionRepository;
    private final WorkoutExecutionEventRepository eventRepository;
    private final TrainingPlanRepository trainingPlanRepository;
    private final Clock clock;
    private final pl.strava.analizator.domain.port.CoachingFeedbackRepository coachingFeedbackRepository;
    private final WorkoutActivityMatchingService activityMatching;
    private final pl.strava.analizator.domain.port.AthleteProfileRepository profileRepository;

    @Transactional
    public WorkoutExecution start(UUID scheduledWorkoutId, String idempotencyKey, Instant requestedAt,
                                  String deliveryMethod) {
        requireKey(idempotencyKey);
        var existing = executionRepository.findByStartIdempotencyKey(idempotencyKey);
        if (existing.isPresent()) {
            return reconcileAndSave(existing.get(), now(requestedAt));
        }
        executionRepository.findActive().ifPresent(active -> {
            throw new IllegalStateException(Lang.of("Inne wykonanie treningu jest już aktywne: ", "Another workout is already running: ") + active.getId());
        });
        TrainingPlan plan = trainingPlanRepository.findById(scheduledWorkoutId)
                .orElseThrow(() -> new NotFoundException("Scheduled workout not found: " + scheduledWorkoutId));
        var expandedSteps = WorkoutStepExpander.expand(plan.getWorkoutStepsSnapshot());
        if (expandedSteps.isEmpty()) {
            throw new IllegalStateException("Scheduled workout has no executable snapshot");
        }
        Instant at = now(requestedAt);
        // the thresholds of the day it is ridden: the plan's copy is from the day it was planned (a ramp test in
        // between left every planned workout at the old watts) and stays only for values the profile lacks
        var profile = profileRepository.findFirst().orElse(null);
        WorkoutExecution ready = WorkoutExecution.builder()
                .id(UUID.randomUUID()).scheduledWorkoutId(plan.getId())
                .workoutTemplateRevision(plan.getWorkoutTemplateRevision())
                .workoutNameSnapshot(plan.getWorkoutNameSnapshot() != null
                        ? plan.getWorkoutNameSnapshot() : plan.getPlannedDescription())
                .stepsSnapshot(expandedSteps)
                .ftpWatts(current(profile == null ? null : profile.getFtpWatts(), plan.getFtpWatts()))
                .lthrBpm(current(profile == null ? null : profile.getLthrBpm(), plan.getLthrBpm()))
                .maxHrBpm(current(profile == null ? null : profile.getMaxHrBpm(), plan.getMaxHrBpm()))
                .restingHrBpm(current(profile == null ? null : profile.getRestingHrBpm(), plan.getRestingHrBpm()))
                .startedAt(at).status(WorkoutExecutionStatus.READY)
                .currentStepIndex(0).workoutElapsedMs(0).stepElapsedMs(0)
                .intensityAdjustmentPct(0).skippedStepIndexes(List.of()).repeatedStepIndexes(List.of())
                .activityMatchStatus("PENDING").complianceStatus("UNKNOWN")
                .complianceAlgorithmVersion(COMPLIANCE_VERSION)
                .startIdempotencyKey(idempotencyKey)
                .deliveryMethod(deliveryMethod != null ? deliveryMethod : "ON_DEVICE")
                .stateVersion(0).createdAt(at).updatedAt(at).build();
        WorkoutExecution started = executionRepository.save(WorkoutRunner.start(ready, at));
        appendEvent(started, "START", idempotencyKey, at, "{}");
        return started;
    }

    private static Integer current(Short profileValue, Integer planned) {
        return profileValue != null && profileValue > 0 ? Integer.valueOf(profileValue) : planned;
    }

    @Transactional
    public WorkoutExecution active() {
        return executionRepository.findActive()
                .map(execution -> reconcileAndSave(execution, clock.instant()))
                .orElse(null);
    }

    @Transactional
    public WorkoutExecution get(UUID id) {
        return reconcileAndSave(find(id), clock.instant());
    }

    /**
     * Heartbeat of the player holding the workout, or a takeover from it. The answer names the device that holds it
     * now; the workout state is left alone, so a heartbeat can never overwrite an event sent at the same moment.
     */
    @Transactional
    public WorkoutExecution claim(UUID id, String deviceId, String deviceName, boolean takeover) {
        if (deviceId == null || deviceId.isBlank() || deviceId.length() > 64) {
            throw new IllegalArgumentException("A valid deviceId is required");
        }
        String name = deviceName == null || deviceName.isBlank() ? null
                : deviceName.strip().substring(0, Math.min(80, deviceName.strip().length()));
        executionRepository.claim(id, deviceId, name, clock.instant(), takeover);
        return find(id);
    }

    @Transactional
    public WorkoutExecution applyEvent(UUID id, WorkoutExecutionEventRequest request) {
        requireKey(request.getIdempotencyKey());
        WorkoutExecution execution = find(id);
        if (eventRepository.findByExecutionIdAndIdempotencyKey(id, request.getIdempotencyKey()).isPresent()) {
            return reconcileAndSave(execution, now(request.getOccurredAt()));
        }
        requireHolder(execution, request.getDeviceId());
        Instant at = now(request.getOccurredAt());
        // a device clock behind the server: an event before the server's own last reconcile would count that time twice
        if (execution.getRunningSince() != null && at.isBefore(execution.getRunningSince())) {
            at = execution.getRunningSince();
        }
        String type = request.getType() == null ? "CHECKPOINT" : request.getType().toUpperCase(Locale.ROOT);
        if ("INTENSITY".equals(type) && request.getIntensityDeltaPct() == null) {
            throw new IllegalArgumentException("INTENSITY needs intensityDeltaPct");
        }
        WorkoutExecution updated = switch (type) {
            case "PAUSE" -> WorkoutRunner.pause(execution, at);
            case "RESUME" -> WorkoutRunner.resume(execution, at);
            case "SKIP_STEP" -> WorkoutRunner.skipStep(execution, at);
            case "PREVIOUS_STEP", "REPEAT_STEP" -> WorkoutRunner.previousStep(execution, at);
            case "INTENSITY" -> WorkoutRunner.changeIntensity(execution, request.getIntensityDeltaPct(), at);
            case "CHECKPOINT", "LAP" -> "LAP".equals(type)
                    ? WorkoutRunner.skipStep(execution, at) : WorkoutRunner.reconcile(execution, at);
            default -> throw new IllegalArgumentException("Unsupported execution event: " + type);
        };
        updated = executionRepository.save(updated);
        String payload = request.getIntensityDeltaPct() != null
                ? "{\"intensityDeltaPct\":" + request.getIntensityDeltaPct() + "}" : "{}";
        appendEvent(updated, type, request.getIdempotencyKey(), at, payload);
        return updated;
    }

    @Transactional
    public WorkoutExecution finish(UUID id, String idempotencyKey, Instant requestedAt, boolean abort) {
        return finish(id, idempotencyKey, requestedAt, abort, null, null);
    }

    public WorkoutExecution finish(UUID id, String idempotencyKey, Instant requestedAt, boolean abort, String controlMode,
                                   String deviceId) {
        requireKey(idempotencyKey);
        var existing = executionRepository.findByFinishIdempotencyKey(idempotencyKey);
        if (existing.isPresent()) {
            if (!existing.get().getId().equals(id)) {
                throw new IllegalStateException("Idempotency key belongs to another execution");
            }
            return existing.get();
        }
        WorkoutExecution execution = find(id);
        requireHolder(execution, deviceId);
        Instant at = now(requestedAt);
        WorkoutExecution finished;
        if (execution.getStatus() == WorkoutExecutionStatus.COMPLETED && !abort) {
            finished = execution;
        } else if (execution.getStatus() == WorkoutExecutionStatus.ABORTED && abort) {
            finished = execution;
        } else {
            finished = abort ? WorkoutRunner.abort(execution, at) : WorkoutRunner.complete(execution, at);
        }
        finished = executionRepository.save(finished.toBuilder().finishIdempotencyKey(idempotencyKey).build());
        appendEvent(finished, abort ? "ABORT" : "COMPLETE", idempotencyKey, at,
                MODES_WITHOUT_POWER_TARGETS.contains(String.valueOf(controlMode)) ? "{\"controlMode\":\"" + controlMode + "\"}" : "{}");
        updatePlanStatus(finished, abort);
        saveCoachingFeedback(finished);
        matchRideAfterCommit();
        return finished;
    }

    /**
     * A plan already done (ride linked or COMPLETED) keeps its state: a mistaken Start → Finish on it must not turn it
     * SKIPPED. An abort after {@link #PARTIAL_AFTER_MS} of riding is PARTIAL, so its ride can still be linked.
     */
    private void updatePlanStatus(WorkoutExecution finished, boolean abort) {
        var plan = trainingPlanRepository.findById(finished.getScheduledWorkoutId()).orElse(null);
        if (plan != null && (plan.getActualActivityId() != null || plan.getStatus() == TrainingPlanStatus.COMPLETED)) {
            return;
        }
        TrainingPlanStatus status = !abort ? TrainingPlanStatus.COMPLETED
                : finished.getWorkoutElapsedMs() >= PARTIAL_AFTER_MS ? TrainingPlanStatus.PARTIAL : TrainingPlanStatus.SKIPPED;
        trainingPlanRepository.updateStatus(finished.getScheduledWorkoutId(), status);
    }

    static final long PARTIAL_AFTER_MS = 5 * 60_000L;
    private static final Set<String> MODES_WITHOUT_POWER_TARGETS = Set.of("hr", "route");

    /**
     * The ride may already be imported (the Garmin synced before Finish was tapped, or the offline queue sent it
     * late); import-time matching would then wait for the next ride. Runs after commit, in its own transaction.
     */
    private void matchRideAfterCommit() {
        Runnable match = () -> {
            try {
                activityMatching.matchPendingInNewTransaction();
            } catch (RuntimeException e) {
                log.warn("Matching rides after finishing a workout failed: {}", e.getMessage());
            }
        };
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    match.run();
                }
            });
        } else {
            match.run();
        }
    }

    @Transactional
    public WorkoutExecution feedback(UUID id, Integer rpe, String feeling, String notes) {
        if (rpe != null && (rpe < 1 || rpe > 10)) {
            throw new IllegalArgumentException("RPE must be between 1 and 10");
        }
        WorkoutExecution execution = find(id);
        Instant at = clock.instant();
        WorkoutExecution saved = executionRepository.save(execution.toBuilder()
                .rpe(rpe).feeling(feeling).notes(notes)
                .stateVersion(execution.getStateVersion() + 1).updatedAt(at).build());
        saveCoachingFeedback(saved);
        return saved;
    }

    private void saveCoachingFeedback(WorkoutExecution execution) {
        if (execution.getFinishedAt() == null) return;
        String type = trainingPlanRepository.findById(execution.getScheduledWorkoutId())
                .map(TrainingPlan::getPlannedType).orElse("UNKNOWN");
        coachingFeedbackRepository.save(pl.strava.analizator.domain.model.CoachingFeedback.builder()
                .id(UUID.randomUUID()).sourceKey("execution:" + execution.getId())
                .occurredAt(execution.getFinishedAt()).sessionType(type).rpe(execution.getRpe())
                .completed(execution.getStatus() == WorkoutExecutionStatus.COMPLETED).build());
    }

    private WorkoutExecution reconcileAndSave(WorkoutExecution execution, Instant at) {
        WorkoutExecution reconciled = WorkoutRunner.reconcile(execution, at);
        return reconciled == execution ? execution : executionRepository.save(reconciled);
    }

    /** A player that lost the workout to another device (its offline queue, a timer that ran out) must not steer it. */
    private static void requireHolder(WorkoutExecution execution, String deviceId) {
        if (deviceId != null && execution.getDeviceId() != null && !deviceId.equals(execution.getDeviceId())) {
            throw new IllegalStateException(Lang.of("Ten trening przejęło inne urządzenie", "Another device took this workout over")
                    + (execution.getDeviceName() == null ? "" : ": " + execution.getDeviceName()));
        }
    }

    private WorkoutExecution find(UUID id) {
        return executionRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Workout execution not found: " + id));
    }

    private void appendEvent(WorkoutExecution execution, String type, String key, Instant at, String payload) {
        eventRepository.save(WorkoutExecutionEvent.builder().id(UUID.randomUUID())
                .executionId(execution.getId()).sequenceNo(eventRepository.nextSequence(execution.getId()))
                .eventType(type).occurredAt(at).workoutElapsedMs(execution.getWorkoutElapsedMs())
                .stepIndex(execution.getCurrentStepIndex()).payload(payload)
                .idempotencyKey(key).createdAt(clock.instant()).build());
    }

    private Instant now(Instant requested) {
        Instant server = clock.instant();
        if (requested == null) {
            return server;
        }
        if (requested.isAfter(server.plusSeconds(60))) {
            throw new IllegalArgumentException("Event timestamp outside allowed clock window");
        }
        return requested;
    }

    private void requireKey(String key) {
        if (key == null || key.isBlank() || key.length() > 100) {
            throw new IllegalArgumentException("A valid idempotencyKey is required");
        }
    }
}
