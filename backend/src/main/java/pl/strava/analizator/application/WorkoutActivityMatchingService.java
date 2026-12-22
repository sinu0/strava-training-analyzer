package pl.strava.analizator.application;

import pl.strava.analizator.domain.i18n.Lang;
import pl.strava.analizator.domain.model.DataAvailability;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.Locale;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.TrainingPlanStatus;
import pl.strava.analizator.domain.model.WorkoutExecution;
import pl.strava.analizator.domain.model.WorkoutExecutionStatus;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.domain.port.TrainingPlanRepository;
import pl.strava.analizator.domain.port.WorkoutExecutionRepository;

@Service
@RequiredArgsConstructor
public class WorkoutActivityMatchingService {
    private static final Duration MATCH_WINDOW = Duration.ofMinutes(45);
    private static final Duration MANUAL_WINDOW = Duration.ofHours(6);
    /** An aborted attempt shorter than this (a restart, a test) is not a ride to link. */
    private static final Duration MIN_ABORTED_RIDE = Duration.ofMinutes(5);
    private static final double MIN_COVERAGE = 0.8;

    private final WorkoutExecutionRepository executionRepository;
    private final TrainingPlanRepository trainingPlanRepository;
    private final ActivityRepository activityRepository;
    private final Clock clock;
    private final pl.strava.analizator.domain.port.WorkoutExecutionEventRepository events;

    @Transactional
    public void matchImported(Activity imported) {
        if (imported == null || imported.getId() == null) {
            return;
        }
        matchPending();
        refreshCompliance(imported);
    }

    /**
     * A ride first stored without streams (a Strava error) leaves the score UNKNOWN; when it is imported again with
     * them, score the linked run now instead of never.
     */
    private void refreshCompliance(Activity imported) {
        executionRepository.findByActivityId(imported.getId())
                .filter(execution -> "UNKNOWN".equals(execution.getComplianceStatus()))
                .ifPresent(execution -> {
                    Compliance compliance = evaluate(execution, imported);
                    if ("UNKNOWN".equals(compliance.status())) {
                        return;
                    }
                    executionRepository.save(execution.toBuilder()
                            .complianceStatus(compliance.status()).complianceScore(compliance.score())
                            .complianceAlgorithmVersion(pl.strava.analizator.domain.workout.WorkoutComplianceEvaluator.VERSION)
                            .stateVersion(execution.getStateVersion() + 1).updatedAt(clock.instant()).build());
                    trainingPlanRepository.findById(execution.getScheduledWorkoutId()).ifPresent(plan ->
                            trainingPlanRepository.save(plan.toBuilder().compliancePct(compliance.score() != null
                                    ? java.math.BigDecimal.valueOf(compliance.score()) : null).build()));
                });
    }

    /**
     * Links finished runs to imported rides. The longest run picks first and a ride linked once is not offered
     * again: a second link to the same ride would break the unique activity_id and roll back every later match.
     */
    @Transactional
    public void matchPending() {
        Set<UUID> taken = new HashSet<>();
        List<WorkoutExecution> pending = executionRepository.findFinishedWithoutActivity().stream()
                .sorted(Comparator.comparingLong(WorkoutExecution::getWorkoutElapsedMs).reversed())
                .toList();
        for (WorkoutExecution execution : pending) {
            List<Activity> candidates = candidates(execution).stream()
                    .filter(activity -> !taken.contains(activity.getId()) && !executionRepository.isActivityLinked(activity.getId()))
                    .toList();
            List<Activity> explicit = candidates.stream().filter(activity -> containsExecutionId(activity, execution.getId())).toList();
            Activity chosen = null;
            if (explicit.size() == 1) {
                chosen = link(execution, explicit.getFirst(), "EXPLICIT");
            } else if (explicit.size() > 1 || candidates.size() > 1) {
                markAmbiguous(execution);
            } else if (candidates.size() == 1) {
                chosen = link(execution, candidates.getFirst(), "AUTO");
            }
            if (chosen != null) {
                taken.add(chosen.getId());
            }
        }
    }

    /** For callers running after another transaction committed (Spring: afterCommit needs REQUIRES_NEW). */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void matchPendingInNewTransaction() {
        matchPending();
    }

    /**
     * Cycling rides near the plan's latest finished run that no other run is linked to, newest first. A plan done
     * without the player (FIT export on the head unit) has no run: rides from its day, give or take one, that no
     * other run or plan holds.
     */
    @Transactional(readOnly = true)
    public List<Activity> rideCandidates(UUID planId) {
        var execution = latestFinished(planId);
        OffsetDateTime from, to;
        java.util.Set<UUID> heldByPlans;
        if (execution.isPresent()) {
            from = OffsetDateTime.ofInstant(execution.get().getStartedAt().minus(MANUAL_WINDOW), ZoneOffset.UTC);
            to = OffsetDateTime.ofInstant(execution.get().getFinishedAt().plus(MANUAL_WINDOW), ZoneOffset.UTC);
            heldByPlans = java.util.Set.of();
        } else {
            var plan = planDoneWithoutPlayer(planId);
            from = plan.getDate().minusDays(1).atStartOfDay(clock.getZone()).toOffsetDateTime();
            to = plan.getDate().plusDays(2).atStartOfDay(clock.getZone()).toOffsetDateTime();
            heldByPlans = ridesHeldByPlans(plan);
        }
        return activityRepository.findByStartedAtBetween(from, to).stream()
                .filter(Activity::isCycling)
                .filter(activity -> !executionRepository.isActivityLinked(activity.getId()))
                .filter(activity -> !heldByPlans.contains(activity.getId()))
                .sorted(Comparator.comparing(Activity::getStartedAt).reversed())
                .toList();
    }

    /** The rider's choice for a run automatic matching left AMBIGUOUS or unlinked. */
    @Transactional
    public void linkManually(UUID planId, UUID activityId) {
        var finished = latestFinished(planId);
        Activity activity = activityRepository.findById(activityId)
                .orElseThrow(() -> new NotFoundException("Activity not found: " + activityId));
        if (!activity.isCycling()) {
            throw new IllegalArgumentException(Lang.of("Z treningiem można połączyć tylko jazdę na rowerze.", "Only a cycling activity can be linked to a workout."));
        }
        if (finished.isEmpty()) {
            linkPlanWithoutRun(planDoneWithoutPlayer(planId), activity);
            return;
        }
        WorkoutExecution execution = finished.get();
        if (activityId.equals(execution.getActivityId())) {
            return;
        }
        if (execution.getActivityId() != null) {
            throw new IllegalStateException(Lang.of("Ten trening jest już połączony z inną jazdą.", "The workout is already linked to another ride."));
        }
        if (executionRepository.isActivityLinked(activityId)) {
            throw new IllegalStateException(Lang.of("Ta jazda jest już połączona z innym treningiem.", "The ride is already linked to another workout."));
        }
        link(execution, activity, "MANUAL");
    }

    private java.util.Optional<WorkoutExecution> latestFinished(UUID planId) {
        return executionRepository.findLatestByScheduledWorkoutId(planId)
                .filter(e -> (e.getStatus() == WorkoutExecutionStatus.COMPLETED || e.getStatus() == WorkoutExecutionStatus.ABORTED)
                        && e.getStartedAt() != null && e.getFinishedAt() != null);
    }

    /** A plan marked done (or partly done) by the rider without a finished player run. */
    private pl.strava.analizator.domain.model.TrainingPlan planDoneWithoutPlayer(UUID planId) {
        return trainingPlanRepository.findById(planId)
                .filter(plan -> plan.getStatus() == TrainingPlanStatus.COMPLETED || plan.getStatus() == TrainingPlanStatus.PARTIAL)
                .orElseThrow(() -> new NotFoundException("No finished workout run for plan: " + planId));
    }

    private java.util.Set<UUID> ridesHeldByPlans(pl.strava.analizator.domain.model.TrainingPlan plan) {
        return trainingPlanRepository.findByDateRange(plan.getDate().minusDays(2), plan.getDate().plusDays(2)).stream()
                .filter(other -> !other.getId().equals(plan.getId()))
                .map(pl.strava.analizator.domain.model.TrainingPlan::getActualActivityId)
                .filter(java.util.Objects::nonNull)
                .collect(java.util.stream.Collectors.toSet());
    }

    /** No run to align the ride with, so no compliance score: the plan only learns which ride was it. */
    private void linkPlanWithoutRun(pl.strava.analizator.domain.model.TrainingPlan plan, Activity activity) {
        if (activity.getId().equals(plan.getActualActivityId())) {
            return;
        }
        if (plan.getActualActivityId() != null) {
            throw new IllegalStateException(Lang.of("Ten trening jest już połączony z inną jazdą.", "The workout is already linked to another ride."));
        }
        if (executionRepository.isActivityLinked(activity.getId()) || ridesHeldByPlans(plan).contains(activity.getId())) {
            throw new IllegalStateException(Lang.of("Ta jazda jest już połączona z innym treningiem.", "The ride is already linked to another workout."));
        }
        trainingPlanRepository.save(plan.toBuilder().actualActivityId(activity.getId()).activityMatchStatus("MANUAL").build());
    }

    public List<Activity> candidates(UUID executionId) {
        return candidates(find(executionId));
    }

    private List<Activity> candidates(WorkoutExecution execution) {
        if (execution.getStartedAt() == null || execution.getFinishedAt() == null) {
            return List.of();
        }
        boolean trivialAbort = execution.getStatus() == WorkoutExecutionStatus.ABORTED
                && execution.getWorkoutElapsedMs() < MIN_ABORTED_RIDE.toMillis();
        OffsetDateTime from = OffsetDateTime.ofInstant(execution.getStartedAt().minus(MATCH_WINDOW), ZoneOffset.UTC);
        OffsetDateTime to = OffsetDateTime.ofInstant(execution.getFinishedAt().plus(MATCH_WINDOW), ZoneOffset.UTC);
        long executionSeconds = Math.max(1, execution.getWorkoutElapsedMs() / 1000);
        return activityRepository.findByStartedAtBetween(from, to).stream()
                .filter(Activity::isCycling)
                .filter(activity -> containsExecutionId(activity, execution.getId())
                        || (!trivialAbort && (credibleTiming(activity, execution, executionSeconds) || covers(activity, execution))))
                .toList();
    }

    private boolean credibleTiming(Activity activity, WorkoutExecution execution, long executionSeconds) {
        if (activity.getStartedAt() == null) {
            return false;
        }
        long startDelta = Math.abs(Duration.between(execution.getStartedAt(),
                activity.getStartedAt().toInstant()).toSeconds());
        Integer duration = activity.getElapsedTimeSec() != null
                ? activity.getElapsedTimeSec() : activity.getMovingTimeSec();
        if (duration == null) {
            return startDelta <= MATCH_WINDOW.toSeconds();
        }
        long allowedDurationDelta = Math.max(900, Math.round(executionSeconds * 0.40));
        return startDelta <= MATCH_WINDOW.toSeconds()
                && Math.abs(duration.longValue() - executionSeconds) <= allowedDurationDelta;
    }

    /** The recording spans the run: warm-up before starting the workout or cool-down after it make the ride longer. */
    private boolean covers(Activity activity, WorkoutExecution execution) {
        if (activity.getStartedAt() == null || activity.getElapsedTimeSec() == null) {
            return false;
        }
        Instant rideStart = activity.getStartedAt().toInstant();
        Instant rideEnd = rideStart.plusSeconds(activity.getElapsedTimeSec());
        Instant from = execution.getStartedAt().isAfter(rideStart) ? execution.getStartedAt() : rideStart;
        Instant to = execution.getFinishedAt().isBefore(rideEnd) ? execution.getFinishedAt() : rideEnd;
        long run = Duration.between(execution.getStartedAt(), execution.getFinishedAt()).toSeconds();
        return run > 0 && to.isAfter(from) && Duration.between(from, to).toSeconds() >= run * MIN_COVERAGE;
    }

    private Activity link(WorkoutExecution execution, Activity activity, String matchStatus) {
        Compliance compliance = evaluate(execution, activity);
        executionRepository.save(execution.toBuilder()
                .activityId(activity.getId()).activityMatchStatus(matchStatus)
                .complianceStatus(compliance.status()).complianceScore(compliance.score())
                .complianceAlgorithmVersion(pl.strava.analizator.domain.workout.WorkoutComplianceEvaluator.VERSION)
                .stateVersion(execution.getStateVersion() + 1).updatedAt(clock.instant()).build());
        trainingPlanRepository.findById(execution.getScheduledWorkoutId())
                // a second run of the same plan (a mistaken restart) must not replace the ride already linked to it;
                // a manual link is the rider's choice and wins
                .filter(plan -> "MANUAL".equals(matchStatus) || plan.getActualActivityId() == null || plan.getActualActivityId().equals(activity.getId()))
                .ifPresent(plan -> trainingPlanRepository.save(plan.toBuilder().actualActivityId(activity.getId())
                        .activityMatchStatus(matchStatus)
                        // an aborted run was still ridden, in part
                        .status(execution.getStatus() == WorkoutExecutionStatus.ABORTED ? TrainingPlanStatus.PARTIAL : TrainingPlanStatus.COMPLETED)
                        .compliancePct(compliance.score() != null
                                ? java.math.BigDecimal.valueOf(compliance.score()) : null).build()));
        return activity;
    }

    private void markAmbiguous(WorkoutExecution execution) {
        if ("AMBIGUOUS".equals(execution.getActivityMatchStatus())) {
            return; // already marked: no new state version on every import
        }
        executionRepository.save(execution.toBuilder().activityMatchStatus("AMBIGUOUS")
                .stateVersion(execution.getStateVersion() + 1).updatedAt(clock.instant()).build());
        trainingPlanRepository.findById(execution.getScheduledWorkoutId()).ifPresent(plan ->
                trainingPlanRepository.save(plan.toBuilder().activityMatchStatus("AMBIGUOUS").build()));
    }

    private Compliance evaluate(WorkoutExecution execution, Activity activity) {
        var evaluator = new pl.strava.analizator.domain.workout.WorkoutComplianceEvaluator();
        List<pl.strava.analizator.domain.model.WorkoutExecutionEvent> timelineEvents =
                events.findByExecutionIdOrderBySequenceNo(execution.getId());
        pl.strava.analizator.domain.workout.WorkoutCompliance result;
        // only modes without power targets are stored; the key alone, as jsonb comes back with its own spacing
        boolean withoutPowerTargets = !timelineEvents.isEmpty() && timelineEvents.getLast().getPayload() != null
                && timelineEvents.getLast().getPayload().contains("\"controlMode\"");
        if (withoutPowerTargets) {
            // the trainer followed a heart-rate target or a route: power below the plan's targets was the point, not a miss
            result = evaluator.unknown("Jazda w trybie tętna lub trasy: cele mocy nie są oceniane.");
        } else if (!timelineEvents.isEmpty()) {
            var timeline = new pl.strava.analizator.domain.workout.WorkoutTimelineReconstructor()
                    .reconstruct(execution, timelineEvents);
            result = evaluator.evaluate(timeline, execution.getFtpWatts(), activity);
        } else {
            boolean changed = events.hasTimelineChanges(execution.getId()) || execution.getIntensityAdjustmentPct() != 0
                    || (execution.getSkippedStepIndexes() != null && !execution.getSkippedStepIndexes().isEmpty())
                    || (execution.getRepeatedStepIndexes() != null && !execution.getRepeatedStepIndexes().isEmpty());
            boolean aligned = activity.getStartedAt() != null && execution.getStartedAt() != null
                    && Math.abs(Duration.between(execution.getStartedAt(), activity.getStartedAt().toInstant()).toSeconds()) <= 10;
            boolean paused = execution.getFinishedAt() == null || execution.getStartedAt() == null
                    || Math.abs(Duration.between(execution.getStartedAt(), execution.getFinishedAt()).toMillis()
                            - execution.getWorkoutElapsedMs()) > 10_000;
            result = changed || !aligned || paused
                    ? evaluator.unknown("Brak dziennika dla zmienionej lub niezgodnej osi czasu wykonania.")
                    : evaluator.evaluate(execution.getStepsSnapshot(), execution.getFtpWatts(), activity);
        }
        return new Compliance(result.getAvailability() == DataAvailability.AVAILABLE ? "COMPLETE" : result.getAvailability().name(), result.getScore());
    }

    private boolean containsExecutionId(Activity activity, UUID executionId) {
        String marker = executionId.toString().toLowerCase(Locale.ROOT);
        return (activity.getName() != null && activity.getName().toLowerCase(Locale.ROOT).contains(marker))
                || (activity.getDescription() != null && activity.getDescription().toLowerCase(Locale.ROOT).contains(marker));
    }

    private WorkoutExecution find(UUID id) {
        return executionRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Workout execution not found: " + id));
    }

    private record Compliance(String status, Integer score) {
    }
}
