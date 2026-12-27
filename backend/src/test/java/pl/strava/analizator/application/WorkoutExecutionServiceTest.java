package pl.strava.analizator.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import pl.strava.analizator.application.dto.WorkoutExecutionEventRequest;
import pl.strava.analizator.domain.model.TrainingPlan;
import pl.strava.analizator.domain.model.TrainingPlanStatus;
import pl.strava.analizator.domain.model.WorkoutExecution;
import pl.strava.analizator.domain.model.WorkoutExecutionStatus;
import pl.strava.analizator.domain.model.WorkoutStep;
import pl.strava.analizator.domain.port.TrainingPlanRepository;
import pl.strava.analizator.domain.port.WorkoutExecutionEventRepository;
import pl.strava.analizator.domain.port.WorkoutExecutionRepository;

@ExtendWith(MockitoExtension.class)
class WorkoutExecutionServiceTest {
    private static final Instant NOW = Instant.parse("2026-09-03T18:00:00Z");
    @Mock WorkoutExecutionRepository executionRepository;
    @Mock WorkoutExecutionEventRepository eventRepository;
    @Mock TrainingPlanRepository planRepository;
    @Mock pl.strava.analizator.domain.port.CoachingFeedbackRepository coachingFeedbackRepository;
    @Mock WorkoutActivityMatchingService activityMatching;
    @Mock pl.strava.analizator.domain.port.AthleteProfileRepository profileRepository;
    private WorkoutExecutionService service;

    @BeforeEach
    void setUp() {
        service = new WorkoutExecutionService(executionRepository, eventRepository, planRepository,
                Clock.fixed(NOW, ZoneOffset.UTC), coachingFeedbackRepository, activityMatching, profileRepository);
        org.mockito.Mockito.lenient().when(executionRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        org.mockito.Mockito.lenient().when(eventRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        org.mockito.Mockito.lenient().when(eventRepository.nextSequence(any())).thenReturn(1);
    }

    @Test
    void feedbackUsesStableSourceAndHistoricalCompletionDate() {
        WorkoutExecution completed = execution(UUID.randomUUID(), WorkoutExecutionStatus.COMPLETED)
                .toBuilder().finishedAt(NOW.minusSeconds(3600)).build();
        when(executionRepository.findById(completed.getId())).thenReturn(Optional.of(completed));

        service.feedback(completed.getId(), 8, "HARD", "");

        var captor = org.mockito.ArgumentCaptor.forClass(pl.strava.analizator.domain.model.CoachingFeedback.class);
        verify(coachingFeedbackRepository).save(captor.capture());
        assertThat(captor.getValue().getSourceKey()).isEqualTo("execution:" + completed.getId());
        assertThat(captor.getValue().getOccurredAt()).isEqualTo(completed.getFinishedAt());
        assertThat(captor.getValue().getRpe()).isEqualTo(8);
        assertThat(captor.getValue().isCompleted()).isTrue();
    }

    @Test
    void startIsIdempotentAndPreservesNullThresholds() {
        UUID planId = UUID.randomUUID();
        AtomicReference<WorkoutExecution> stored = new AtomicReference<>();
        when(executionRepository.findByStartIdempotencyKey("start-1"))
                .thenAnswer(i -> Optional.ofNullable(stored.get()));
        when(executionRepository.findActive()).thenReturn(Optional.empty());
        when(planRepository.findById(planId)).thenReturn(Optional.of(plan(planId)));
        when(executionRepository.save(any())).thenAnswer(i -> {
            WorkoutExecution value = i.getArgument(0);
            stored.set(value);
            return value;
        });

        WorkoutExecution first = service.start(planId, "start-1", NOW, "ON_DEVICE");
        WorkoutExecution retry = service.start(planId, "start-1", NOW, "ON_DEVICE");

        assertThat(retry.getId()).isEqualTo(first.getId());
        assertThat(first.getStatus()).isEqualTo(WorkoutExecutionStatus.RUNNING);
        assertThat(first.getStepsSnapshot()).hasSize(2);
        assertThat(first.getLthrBpm()).isNull();
        assertThat(first.getMaxHrBpm()).isNull();
    }

    @Test
    void startsFreeRideWithOneOpenStepAndNoTemplate() {
        UUID planId = UUID.randomUUID();
        TrainingPlan freeRide = TrainingPlan.builder().id(planId).date(LocalDate.of(2026, 9, 3))
                .plannedDescription("Jazda swobodna").ftpWatts(280)
                .workoutStepsSnapshot(List.of(WorkoutStep.builder().type("freeRide").name("Jazda swobodna")
                        .durationType("OPEN").build()))
                .status(TrainingPlanStatus.PLANNED).build();
        when(executionRepository.findByStartIdempotencyKey("free-1")).thenReturn(Optional.empty());
        when(executionRepository.findActive()).thenReturn(Optional.empty());
        when(planRepository.findById(planId)).thenReturn(Optional.of(freeRide));

        WorkoutExecution started = service.start(planId, "free-1", NOW, null);

        assertThat(started.getStatus()).isEqualTo(WorkoutExecutionStatus.RUNNING);
        assertThat(started.getWorkoutNameSnapshot()).isEqualTo("Jazda swobodna");
        assertThat(started.getStepsSnapshot()).singleElement()
                .satisfies(step -> assertThat(step.getDurationType()).isEqualTo("OPEN"));
    }

    @Test
    void aWorkoutPlannedBeforeANewFtpRunsAtTheNewFtp() {
        UUID planId = UUID.randomUUID();
        TrainingPlan planned = TrainingPlan.builder().id(planId).date(LocalDate.of(2026, 9, 3))
                .plannedDescription("Sweet spot").ftpWatts(250).lthrBpm(165)
                .workoutStepsSnapshot(List.of(WorkoutStep.builder().type("steady").name("SST")
                        .durationType("OPEN").build()))
                .status(TrainingPlanStatus.PLANNED).build();
        when(executionRepository.findByStartIdempotencyKey("ftp-1")).thenReturn(Optional.empty());
        when(executionRepository.findActive()).thenReturn(Optional.empty());
        when(planRepository.findById(planId)).thenReturn(Optional.of(planned));
        when(profileRepository.findFirst()).thenReturn(Optional.of(
                pl.strava.analizator.domain.model.AthleteProfile.builder().ftpWatts((short) 280).build()));

        WorkoutExecution started = service.start(planId, "ftp-1", NOW, null);

        assertThat(started.getFtpWatts()).isEqualTo(280);
        // a threshold the profile lacks keeps the plan's copy
        assertThat(started.getLthrBpm()).isEqualTo(165);
    }

    @Test
    void refusesSecondActiveExecution() {
        UUID planId = UUID.randomUUID();
        when(executionRepository.findByStartIdempotencyKey("start-2")).thenReturn(Optional.empty());
        when(executionRepository.findActive()).thenReturn(Optional.of(execution(planId, WorkoutExecutionStatus.PAUSED)));

        assertThatThrownBy(() -> service.start(planId, "start-2", NOW, null))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("już aktywne");
        verify(planRepository, never()).findById(any());
    }

    @Test
    void checkpointRestoresElapsedStateAfterBackendRestart() {
        UUID planId = UUID.randomUUID();
        WorkoutExecution persisted = execution(planId, WorkoutExecutionStatus.RUNNING).toBuilder()
                .runningSince(NOW.minusSeconds(75)).build();
        when(executionRepository.findActive()).thenReturn(Optional.of(persisted));

        WorkoutExecution restored = service.active();

        assertThat(restored.getCurrentStepIndex()).isEqualTo(1);
        assertThat(restored.getWorkoutElapsedMs()).isEqualTo(75_000);
        assertThat(restored.getStepElapsedMs()).isEqualTo(15_000);
    }

    @Test
    void finishIsIdempotentAndUpdatesPlanOnce() {
        UUID planId = UUID.randomUUID();
        WorkoutExecution running = execution(planId, WorkoutExecutionStatus.RUNNING);
        AtomicReference<WorkoutExecution> finished = new AtomicReference<>();
        when(executionRepository.findByFinishIdempotencyKey("finish-1"))
                .thenAnswer(i -> Optional.ofNullable(finished.get()));
        when(executionRepository.findById(running.getId())).thenReturn(Optional.of(running));
        when(executionRepository.save(any())).thenAnswer(i -> {
            WorkoutExecution value = i.getArgument(0);
            finished.set(value);
            return value;
        });

        WorkoutExecution first = service.finish(running.getId(), "finish-1", NOW, false);
        WorkoutExecution retry = service.finish(running.getId(), "finish-1", NOW, false);

        assertThat(retry.getId()).isEqualTo(first.getId());
        assertThat(first.getStatus()).isEqualTo(WorkoutExecutionStatus.COMPLETED);
        verify(planRepository).updateStatus(planId, TrainingPlanStatus.COMPLETED);
    }

    @Test
    void aPlayerThatLostTheWorkoutCannotSteerOrEndItButAnyScreenCanEndIt() {
        WorkoutExecution taken = execution(UUID.randomUUID(), WorkoutExecutionStatus.RUNNING).toBuilder()
                .deviceId("phone").deviceName("Android").build();
        when(executionRepository.findById(taken.getId())).thenReturn(Optional.of(taken));
        WorkoutExecutionEventRequest pause = new WorkoutExecutionEventRequest();
        pause.setType("PAUSE");
        pause.setIdempotencyKey("late-pause");
        pause.setDeviceId("laptop");

        assertThatThrownBy(() -> service.applyEvent(taken.getId(), pause)).isInstanceOf(IllegalStateException.class).hasMessageContaining("Android");
        assertThatThrownBy(() -> service.finish(taken.getId(), "late-end", NOW, false, null, "laptop")).isInstanceOf(IllegalStateException.class);
        verify(executionRepository, never()).save(any());

        pause.setDeviceId("phone");
        assertThat(service.applyEvent(taken.getId(), pause).getStatus()).isEqualTo(WorkoutExecutionStatus.PAUSED);
        assertThat(service.finish(taken.getId(), "remote-end", NOW, true).getStatus()).isEqualTo(WorkoutExecutionStatus.ABORTED);
    }

    @Test
    void claimNeedsADeviceAndLeavesTheWorkoutStateAlone() {
        WorkoutExecution running = execution(UUID.randomUUID(), WorkoutExecutionStatus.RUNNING);
        when(executionRepository.findById(running.getId())).thenReturn(Optional.of(running));

        assertThatThrownBy(() -> service.claim(running.getId(), " ", "Android", false)).isInstanceOf(IllegalArgumentException.class);
        service.claim(running.getId(), "phone", "x".repeat(100), true);

        verify(executionRepository).claim(running.getId(), "phone", "x".repeat(80), NOW, true);
        verify(executionRepository, never()).save(any());
    }

    @Test
    void aMistakenRunOnADonePlanLeavesThePlanDone() {
        UUID planId = UUID.randomUUID();
        WorkoutExecution running = execution(planId, WorkoutExecutionStatus.RUNNING);
        when(executionRepository.findById(running.getId())).thenReturn(Optional.of(running));
        when(executionRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        when(planRepository.findById(planId)).thenReturn(Optional.of(pl.strava.analizator.domain.model.TrainingPlan.builder()
                .id(planId).status(TrainingPlanStatus.COMPLETED).actualActivityId(UUID.randomUUID()).build()));

        service.finish(running.getId(), "finish-abort", NOW, true);

        verify(planRepository, org.mockito.Mockito.never()).updateStatus(any(), any());
    }

    @Test
    void anAbortAfterMinutesOfRidingIsPartialNotSkipped() {
        UUID planId = UUID.randomUUID();
        WorkoutExecution running = execution(planId, WorkoutExecutionStatus.RUNNING).toBuilder().workoutElapsedMs(600_000).build();
        when(executionRepository.findById(running.getId())).thenReturn(Optional.of(running));
        when(executionRepository.save(any())).thenAnswer(i -> i.getArgument(0));

        service.finish(running.getId(), "finish-abort", NOW, true);

        verify(planRepository).updateStatus(planId, TrainingPlanStatus.PARTIAL);
    }

    @Test
    void anEventStampedBeforeTheServersLastReconcileDoesNotCountThatTimeTwice() {
        WorkoutExecution running = execution(UUID.randomUUID(), WorkoutExecutionStatus.RUNNING);
        when(executionRepository.findById(running.getId())).thenReturn(Optional.of(running));
        WorkoutExecutionEventRequest request = new WorkoutExecutionEventRequest();
        request.setType("INTENSITY");
        request.setIntensityDeltaPct(5);
        request.setIdempotencyKey("late-clock");
        request.setOccurredAt(NOW.minusSeconds(30)); // the device clock is 30 s behind the server

        WorkoutExecution updated = service.applyEvent(running.getId(), request);

        assertThat(updated.getRunningSince()).isEqualTo(NOW);
    }

    @Test
    void anIntensityEventWithoutADeltaIsRejected() {
        WorkoutExecution running = execution(UUID.randomUUID(), WorkoutExecutionStatus.RUNNING);
        when(executionRepository.findById(running.getId())).thenReturn(Optional.of(running));
        WorkoutExecutionEventRequest request = new WorkoutExecutionEventRequest();
        request.setType("INTENSITY");
        request.setIdempotencyKey("no-delta");
        request.setOccurredAt(NOW);

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.applyEvent(running.getId(), request))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void eventIdempotencyDoesNotApplyIntensityTwice() {
        WorkoutExecution running = execution(UUID.randomUUID(), WorkoutExecutionStatus.RUNNING);
        when(executionRepository.findById(running.getId())).thenReturn(Optional.of(running));
        WorkoutExecutionEventRequest request = new WorkoutExecutionEventRequest();
        request.setType("INTENSITY");
        request.setIntensityDeltaPct(5);
        request.setIdempotencyKey("event-1");
        request.setOccurredAt(NOW);

        WorkoutExecution first = service.applyEvent(running.getId(), request);
        when(eventRepository.findByExecutionIdAndIdempotencyKey(running.getId(), "event-1"))
                .thenReturn(Optional.of(pl.strava.analizator.domain.model.WorkoutExecutionEvent.builder().build()));
        when(executionRepository.findById(running.getId())).thenReturn(Optional.of(first));
        WorkoutExecution retry = service.applyEvent(running.getId(), request);

        assertThat(first.getIntensityAdjustmentPct()).isEqualTo(5);
        assertThat(retry.getIntensityAdjustmentPct()).isEqualTo(5);
    }

    private TrainingPlan plan(UUID id) {
        return TrainingPlan.builder().id(id).date(LocalDate.of(2026, 9, 3))
                .plannedDescription("2 x próg").workoutNameSnapshot("2 x próg")
                .workoutTemplateRevision(4).ftpWatts(280)
                .workoutStepsSnapshot(List.of(WorkoutStep.builder().type("interval").repeat(1)
                        .onDurationSec(60).onPowerPctFtpLow(100).onPowerPctFtpHigh(105)
                        .offDurationSec(60).offPowerPctFtpLow(45).offPowerPctFtpHigh(55).build()))
                .status(TrainingPlanStatus.PLANNED).build();
    }

    private WorkoutExecution execution(UUID planId, WorkoutExecutionStatus status) {
        return WorkoutExecution.builder().id(UUID.randomUUID()).scheduledWorkoutId(planId)
                .workoutNameSnapshot("Test").stepsSnapshot(List.of(
                        WorkoutStep.builder().type("steady").durationSec(60).build(),
                        WorkoutStep.builder().type("steady").durationSec(60).build()))
                .startedAt(NOW.minusSeconds(75)).status(status).currentStepIndex(0)
                .workoutElapsedMs(0).stepElapsedMs(0)
                .runningSince(status == WorkoutExecutionStatus.RUNNING ? NOW : null)
                .skippedStepIndexes(List.of()).repeatedStepIndexes(List.of())
                .startIdempotencyKey("existing").activityMatchStatus("PENDING")
                .complianceStatus("UNKNOWN").complianceAlgorithmVersion("workout-compliance-v1")
                .deliveryMethod("ON_DEVICE").createdAt(NOW).updatedAt(NOW).build();
    }
}
