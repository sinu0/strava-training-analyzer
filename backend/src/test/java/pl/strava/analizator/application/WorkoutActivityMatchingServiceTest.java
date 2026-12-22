package pl.strava.analizator.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.WorkoutExecution;
import pl.strava.analizator.domain.model.WorkoutExecutionEvent;
import pl.strava.analizator.domain.model.WorkoutExecutionStatus;
import pl.strava.analizator.domain.model.WorkoutStep;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.domain.port.TrainingPlanRepository;
import pl.strava.analizator.domain.port.WorkoutExecutionRepository;

@ExtendWith(MockitoExtension.class)
class WorkoutActivityMatchingServiceTest {
    private static final Instant START = Instant.parse("2026-09-03T16:00:00Z");
    @Mock WorkoutExecutionRepository executionRepository;
    @Mock TrainingPlanRepository planRepository;
    @Mock ActivityRepository activityRepository;
    @Mock pl.strava.analizator.domain.port.WorkoutExecutionEventRepository events;
    private WorkoutActivityMatchingService service;

    @BeforeEach
    void setUp() {
        service = new WorkoutActivityMatchingService(executionRepository, planRepository, activityRepository,
                Clock.fixed(START.plusSeconds(4000), ZoneOffset.UTC), events);
        org.mockito.Mockito.lenient().when(executionRepository.save(any())).thenAnswer(i -> i.getArgument(0));
    }

    @Test
    void linksOnlyCredibleCyclingActivityAndEvaluatesSnapshot() {
        WorkoutExecution execution = execution();
        int[] power = new int[61];
        java.util.Arrays.fill(power, 200);
        Activity matching = activity("Ride", 0, 60, power, java.util.stream.IntStream.rangeClosed(0, 60).toArray())
                .toBuilder().deviceWatts(true).build();
        Activity run = activity("Run", 30, 60, null, null);
        when(executionRepository.findFinishedWithoutActivity()).thenReturn(List.of(execution));
        when(activityRepository.findByStartedAtBetween(any(), any())).thenReturn(List.of(run, matching));
        when(planRepository.findById(execution.getScheduledWorkoutId())).thenReturn(Optional.empty());

        service.matchImported(matching);

        org.mockito.ArgumentCaptor<WorkoutExecution> captor =
                org.mockito.ArgumentCaptor.forClass(WorkoutExecution.class);
        org.mockito.Mockito.verify(executionRepository).save(captor.capture());
        assertThat(captor.getValue().getActivityId()).isEqualTo(matching.getId());
        assertThat(captor.getValue().getActivityMatchStatus()).isEqualTo("AUTO");
        assertThat(captor.getValue().getComplianceStatus()).isEqualTo("COMPLETE");
        assertThat(captor.getValue().getComplianceScore()).isEqualTo(100);
        assertThat(captor.getValue().getComplianceAlgorithmVersion()).isEqualTo("workout-compliance-v3");
    }

    @Test
    void multipleCredibleCandidatesRemainAmbiguous() {
        WorkoutExecution execution = execution();
        Activity first = activity("Ride", 30, 60, null, null);
        Activity second = activity("VirtualRide", 90, 65, null, null);
        when(executionRepository.findFinishedWithoutActivity()).thenReturn(List.of(execution));
        when(activityRepository.findByStartedAtBetween(any(), any())).thenReturn(List.of(first, second));
        when(planRepository.findById(execution.getScheduledWorkoutId())).thenReturn(Optional.empty());

        service.matchImported(first);

        org.mockito.ArgumentCaptor<WorkoutExecution> captor =
                org.mockito.ArgumentCaptor.forClass(WorkoutExecution.class);
        org.mockito.Mockito.verify(executionRepository).save(captor.capture());
        assertThat(captor.getValue().getActivityId()).isNull();
        assertThat(captor.getValue().getActivityMatchStatus()).isEqualTo("AMBIGUOUS");
        assertThat(captor.getValue().getComplianceScore()).isNull();
    }

    @Test
    void missingStreamsProducesUnknownInsteadOfArtificialZero() {
        WorkoutExecution execution = execution();
        Activity matching = activity("Ride", 60, 60, null, null);
        when(executionRepository.findFinishedWithoutActivity()).thenReturn(List.of(execution));
        when(activityRepository.findByStartedAtBetween(any(), any())).thenReturn(List.of(matching));
        when(planRepository.findById(execution.getScheduledWorkoutId())).thenReturn(Optional.empty());

        service.matchImported(matching);

        org.mockito.ArgumentCaptor<WorkoutExecution> captor =
                org.mockito.ArgumentCaptor.forClass(WorkoutExecution.class);
        org.mockito.Mockito.verify(executionRepository).save(captor.capture());
        assertThat(captor.getValue().getComplianceStatus()).isEqualTo("UNKNOWN");
        assertThat(captor.getValue().getComplianceScore()).isNull();
    }

    @Test
    void linksARideWithWarmUpAndCoolDownAroundTheWorkout() {
        // 30-min workout inside a 55-min Garmin recording that started 15 min earlier
        WorkoutExecution execution = execution(WorkoutExecutionStatus.COMPLETED, 1800);
        Activity ride = activity("Ride", -900, 3300, null, null);
        when(executionRepository.findFinishedWithoutActivity()).thenReturn(List.of(execution));
        when(activityRepository.findByStartedAtBetween(any(), any())).thenReturn(List.of(ride));
        when(planRepository.findById(execution.getScheduledWorkoutId())).thenReturn(Optional.empty());

        service.matchImported(ride);

        org.mockito.Mockito.verify(executionRepository).save(org.mockito.ArgumentMatchers.argThat(saved -> ride.getId().equals(saved.getActivityId())));
    }

    @ParameterizedTest
    @ValueSource(strings = {"hr", "route"})
    void aRideFollowingPulseOrRouteIsNotScoredAgainstPowerTargets(String mode) {
        WorkoutExecution run = execution(WorkoutExecutionStatus.COMPLETED, 3000);
        Activity ride = activity("VirtualRide", -60, 3200, null, null);
        when(executionRepository.findFinishedWithoutActivity()).thenReturn(List.of(run));
        when(activityRepository.findByStartedAtBetween(any(), any())).thenReturn(List.of(ride));
        when(events.findByExecutionIdOrderBySequenceNo(run.getId())).thenReturn(List.of(
                event(run.getId(), 1, "START", 0, 0, 0),
                WorkoutExecutionEvent.builder().id(UUID.randomUUID()).executionId(run.getId()).sequenceNo(2).eventType("COMPLETE")
                        .occurredAt(START.plusSeconds(3000)).workoutElapsedMs(3_000_000).stepIndex(0)
                        .payload("{\"controlMode\": \"" + mode + "\"}") // spaced as PostgreSQL prints jsonb
                        .idempotencyKey("finish").createdAt(START.plusSeconds(3000)).build()));

        service.matchImported(ride);

        org.mockito.Mockito.verify(executionRepository).save(org.mockito.ArgumentMatchers.argThat(saved ->
                ride.getId().equals(saved.getActivityId()) && "UNKNOWN".equals(saved.getComplianceStatus()) && saved.getComplianceScore() == null));
    }

    @Test
    void aSecondRunDoesNotReplaceTheRideAlreadyLinkedToThePlan() {
        WorkoutExecution second = execution(WorkoutExecutionStatus.ABORTED, 3000);
        Activity ride = activity("VirtualRide", -60, 3200, null, null);
        pl.strava.analizator.domain.model.TrainingPlan done = pl.strava.analizator.domain.model.TrainingPlan.builder()
                .id(second.getScheduledWorkoutId()).status(pl.strava.analizator.domain.model.TrainingPlanStatus.COMPLETED)
                .actualActivityId(java.util.UUID.randomUUID()).build();
        when(executionRepository.findFinishedWithoutActivity()).thenReturn(List.of(second));
        when(activityRepository.findByStartedAtBetween(any(), any())).thenReturn(List.of(ride));
        when(planRepository.findById(second.getScheduledWorkoutId())).thenReturn(Optional.of(done));

        service.matchImported(ride);

        org.mockito.Mockito.verify(planRepository, org.mockito.Mockito.never()).save(any());
    }

    @Test
    void anAbortedRideIsLinkedAndItsPlanMarkedPartial() {
        WorkoutExecution aborted = execution(WorkoutExecutionStatus.ABORTED, 3000);
        Activity ride = activity("VirtualRide", -60, 3200, null, null);
        pl.strava.analizator.domain.model.TrainingPlan plan = pl.strava.analizator.domain.model.TrainingPlan.builder()
                .id(aborted.getScheduledWorkoutId()).status(pl.strava.analizator.domain.model.TrainingPlanStatus.SKIPPED).build();
        when(executionRepository.findFinishedWithoutActivity()).thenReturn(List.of(aborted));
        when(activityRepository.findByStartedAtBetween(any(), any())).thenReturn(List.of(ride));
        when(planRepository.findById(aborted.getScheduledWorkoutId())).thenReturn(Optional.of(plan));

        service.matchImported(ride);

        org.mockito.Mockito.verify(planRepository).save(org.mockito.ArgumentMatchers.argThat(saved ->
                saved.getStatus() == pl.strava.analizator.domain.model.TrainingPlanStatus.PARTIAL && ride.getId().equals(saved.getActualActivityId())));
    }

    @Test
    void oneRideGoesToTheLongestRunAndNeverToALinkedOrTrivialOne() {
        WorkoutExecution restart = execution(WorkoutExecutionStatus.ABORTED, 90);
        WorkoutExecution real = execution(WorkoutExecutionStatus.COMPLETED, 2400);
        Activity ride = activity("Ride", -300, 3000, null, null);
        Activity linkedElsewhere = activity("Ride", -200, 2900, null, null);
        when(executionRepository.findFinishedWithoutActivity()).thenReturn(List.of(restart, real));
        when(executionRepository.isActivityLinked(any())).thenAnswer(i -> linkedElsewhere.getId().equals(i.getArgument(0)));
        when(activityRepository.findByStartedAtBetween(any(), any())).thenReturn(List.of(ride, linkedElsewhere));
        when(planRepository.findById(any())).thenReturn(Optional.empty());

        service.matchImported(ride);

        org.mockito.ArgumentCaptor<WorkoutExecution> captor = org.mockito.ArgumentCaptor.forClass(WorkoutExecution.class);
        org.mockito.Mockito.verify(executionRepository).save(captor.capture());
        assertThat(captor.getValue().getId()).isEqualTo(real.getId());
        assertThat(captor.getValue().getActivityId()).isEqualTo(ride.getId());
    }

    @Test
    void scoresALinkedRunOnceItsRideArrivesWithStreams() {
        int[] power = new int[61];
        java.util.Arrays.fill(power, 200);
        Activity refetched = activity("Ride", 0, 60, power, java.util.stream.IntStream.rangeClosed(0, 60).toArray())
                .toBuilder().deviceWatts(true).build();
        WorkoutExecution linked = execution().toBuilder().activityId(refetched.getId()).activityMatchStatus("AUTO").build();
        when(executionRepository.findFinishedWithoutActivity()).thenReturn(List.of());
        when(executionRepository.findByActivityId(refetched.getId())).thenReturn(Optional.of(linked));
        when(planRepository.findById(linked.getScheduledWorkoutId())).thenReturn(Optional.empty());

        service.matchImported(refetched);

        org.mockito.Mockito.verify(executionRepository).save(org.mockito.ArgumentMatchers.argThat(saved ->
                "COMPLETE".equals(saved.getComplianceStatus()) && Integer.valueOf(100).equals(saved.getComplianceScore())));
    }

    @Test
    void manualLinkUsesTheSharedLinkAndMarksManual() {
        WorkoutExecution run = execution();
        Activity ride = activity("Ride", 30, 60, null, null);
        when(executionRepository.findLatestByScheduledWorkoutId(run.getScheduledWorkoutId())).thenReturn(Optional.of(run));
        when(activityRepository.findById(ride.getId())).thenReturn(Optional.of(ride));
        when(planRepository.findById(run.getScheduledWorkoutId())).thenReturn(Optional.empty());

        service.linkManually(run.getScheduledWorkoutId(), ride.getId());

        org.mockito.Mockito.verify(executionRepository).save(org.mockito.ArgumentMatchers.argThat(saved ->
                ride.getId().equals(saved.getActivityId()) && "MANUAL".equals(saved.getActivityMatchStatus())));
    }

    @Test
    void manualLinkRejectsNonCyclingTakenRideAndAlreadyLinkedRun() {
        WorkoutExecution run = execution();
        UUID plan = run.getScheduledWorkoutId();
        Activity ride = activity("Ride", 30, 60, null, null);
        Activity swim = activity("Swim", 30, 60, null, null);
        when(executionRepository.findLatestByScheduledWorkoutId(plan)).thenReturn(Optional.of(run));
        when(activityRepository.findById(swim.getId())).thenReturn(Optional.of(swim));
        when(activityRepository.findById(ride.getId())).thenReturn(Optional.of(ride));
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.linkManually(plan, swim.getId()))
                .isInstanceOf(IllegalArgumentException.class);
        when(executionRepository.isActivityLinked(ride.getId())).thenReturn(true);
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.linkManually(plan, ride.getId()))
                .isInstanceOf(IllegalStateException.class);
        when(executionRepository.findLatestByScheduledWorkoutId(plan))
                .thenReturn(Optional.of(run.toBuilder().activityId(UUID.randomUUID()).build()));
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.linkManually(plan, ride.getId()))
                .isInstanceOf(IllegalStateException.class);
        org.mockito.Mockito.verify(executionRepository, org.mockito.Mockito.never()).save(any());
    }

    @Test
    void manualLinkNeedsAFinishedRun() {
        UUID plan = UUID.randomUUID();
        when(executionRepository.findLatestByScheduledWorkoutId(plan)).thenReturn(Optional.empty());
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.linkManually(plan, UUID.randomUUID()))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void aPlanDoneWithoutThePlayerOffersRidesOfItsDayAndTakesTheChosenOne() {
        UUID planId = UUID.randomUUID();
        java.time.LocalDate day = START.atZone(ZoneOffset.UTC).toLocalDate();
        var plan = pl.strava.analizator.domain.model.TrainingPlan.builder().id(planId).date(day)
                .status(pl.strava.analizator.domain.model.TrainingPlanStatus.COMPLETED).build();
        Activity ride = activity("Ride", 0, 3600, null, null);
        Activity heldByOtherPlan = activity("Ride", 7200, 3600, null, null);
        when(executionRepository.findLatestByScheduledWorkoutId(planId)).thenReturn(Optional.empty());
        when(planRepository.findById(planId)).thenReturn(Optional.of(plan));
        when(planRepository.findByDateRange(any(), any())).thenReturn(List.of(plan,
                pl.strava.analizator.domain.model.TrainingPlan.builder().id(UUID.randomUUID()).date(day).actualActivityId(heldByOtherPlan.getId()).build()));
        when(activityRepository.findByStartedAtBetween(any(), any())).thenReturn(List.of(ride, heldByOtherPlan));
        when(activityRepository.findById(ride.getId())).thenReturn(Optional.of(ride));
        when(activityRepository.findById(heldByOtherPlan.getId())).thenReturn(Optional.of(heldByOtherPlan));

        assertThat(service.rideCandidates(planId)).containsExactly(ride);
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.linkManually(planId, heldByOtherPlan.getId()))
                .isInstanceOf(IllegalStateException.class);
        service.linkManually(planId, ride.getId());

        org.mockito.Mockito.verify(planRepository).save(org.mockito.ArgumentMatchers.argThat(saved ->
                ride.getId().equals(saved.getActualActivityId()) && "MANUAL".equals(saved.getActivityMatchStatus())
                        && saved.getStatus() == pl.strava.analizator.domain.model.TrainingPlanStatus.COMPLETED));
        org.mockito.Mockito.verify(executionRepository, org.mockito.Mockito.never()).save(any());
    }

    @Test
    void rideCandidatesAreCyclingUnlinkedNewestFirst() {
        WorkoutExecution run = execution();
        Activity older = activity("Ride", -3600, 60, null, null);
        Activity newer = activity("Ride", 600, 60, null, null);
        Activity taken = activity("Ride", 300, 60, null, null);
        Activity swim = activity("Swim", 300, 60, null, null);
        when(executionRepository.findLatestByScheduledWorkoutId(run.getScheduledWorkoutId())).thenReturn(Optional.of(run));
        when(executionRepository.isActivityLinked(any())).thenAnswer(i -> taken.getId().equals(i.getArgument(0)));
        when(activityRepository.findByStartedAtBetween(any(), any())).thenReturn(List.of(older, taken, swim, newer));

        assertThat(service.rideCandidates(run.getScheduledWorkoutId())).containsExactly(newer, older);
    }

    private WorkoutExecution execution(WorkoutExecutionStatus status, int seconds) {
        return execution().toBuilder().id(UUID.randomUUID()).scheduledWorkoutId(UUID.randomUUID()).status(status)
                .finishedAt(START.plusSeconds(seconds)).workoutElapsedMs(seconds * 1000L).build();
    }

    private WorkoutExecution execution() {
        return WorkoutExecution.builder().id(UUID.randomUUID()).scheduledWorkoutId(UUID.randomUUID())
                .workoutNameSnapshot("Snapshot").stepsSnapshot(List.of(WorkoutStep.builder()
                        .type("steady").durationSec(60).powerPctFtpLow(70).powerPctFtpHigh(80).build()))
                .ftpWatts(280).startedAt(START).finishedAt(START.plusSeconds(60))
                .status(WorkoutExecutionStatus.COMPLETED).workoutElapsedMs(60_000)
                .skippedStepIndexes(List.of()).repeatedStepIndexes(List.of())
                .activityMatchStatus("PENDING").complianceStatus("UNKNOWN")
                .complianceAlgorithmVersion("workout-compliance-v1").stateVersion(2)
                .createdAt(START).updatedAt(START.plusSeconds(60)).build();
    }

    private Activity activity(String sport, int startOffsetSec, int durationSec, int[] power, int[] time) {
        return Activity.builder().id(UUID.randomUUID()).sportType(sport).name(sport)
                .startedAt(OffsetDateTime.ofInstant(START.plusSeconds(startOffsetSec), ZoneOffset.UTC))
                .elapsedTimeSec(durationSec).powerStream(power).timeStream(time).build();
    }

    private WorkoutExecutionEvent event(UUID executionId, int sequence, String type, long wallSeconds,
                                        long workoutElapsedMs, int stepIndex) {
        return WorkoutExecutionEvent.builder().id(UUID.randomUUID()).executionId(executionId)
                .sequenceNo(sequence).eventType(type).occurredAt(START.plusSeconds(wallSeconds))
                .workoutElapsedMs(workoutElapsedMs).stepIndex(stepIndex).payload("{}")
                .idempotencyKey("event-" + sequence).createdAt(START.plusSeconds(wallSeconds)).build();
    }
}
