package pl.strava.analizator.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import pl.strava.analizator.application.dto.CalendarDayDto;
import pl.strava.analizator.application.dto.CoachMemorySummaryDto;
import pl.strava.analizator.application.dto.CreateTrainingPlanRequest;
import pl.strava.analizator.application.dto.RecordAdjustmentFeedbackRequest;
import pl.strava.analizator.application.dto.TrainingGoalScorecardDto;
import pl.strava.analizator.application.dto.TrainingPlanDto;
import pl.strava.analizator.application.dto.TrainingPlanProgramDto;
import pl.strava.analizator.application.dto.WorkoutStepInputDto;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.AdjustmentFeedbackDecision;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.model.GoalPriority;
import pl.strava.analizator.routes.domain.PlannedRoute;
import pl.strava.analizator.domain.model.ProgramGoal;
import pl.strava.analizator.domain.model.TrainingAdjustmentFeedback;
import pl.strava.analizator.domain.model.TrainingDayEnvironment;
import pl.strava.analizator.domain.model.TrainingPlan;
import pl.strava.analizator.domain.model.TrainingPlanProgram;
import pl.strava.analizator.domain.model.TrainingPlanStatus;
import pl.strava.analizator.domain.model.WorkoutCategory;
import pl.strava.analizator.domain.model.WorkoutStep;
import pl.strava.analizator.domain.model.WorkoutTemplate;
import pl.strava.analizator.domain.port.ActivityMetricRepository;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.DailyMetricRepository;
import pl.strava.analizator.routes.domain.port.PlannedRouteRepository;
import pl.strava.analizator.domain.port.TrainingAdjustmentFeedbackRepository;
import pl.strava.analizator.domain.port.TrainingDayEnvironmentPort;
import pl.strava.analizator.domain.port.TrainingPlanProgramRepository;
import pl.strava.analizator.domain.port.TrainingPlanRepository;
import pl.strava.analizator.domain.port.WorkoutTemplateRepository;

@ExtendWith(MockitoExtension.class)
class TrainingPlanServiceTest {

    @org.mockito.Spy private java.time.Clock clock = java.time.Clock.systemDefaultZone();

    @Mock
    private TrainingPlanRepository trainingPlanRepository;
    @Mock
    private TrainingPlanProgramRepository programRepository;
    @Mock
    private WorkoutTemplateRepository workoutTemplateRepository;
    @Mock
    private ActivityRepository activityRepository;
    @Mock
    private ActivityMetricRepository activityMetricRepository;
    @Mock
    private AthleteProfileRepository athleteProfileRepository;
    @Mock
    private DailyMetricRepository dailyMetricRepository;
    @Mock
    private PlannedRouteRepository plannedRouteRepository;
    @Mock
    private TrainingDayEnvironmentPort trainingDayEnvironmentPort;
    @Mock
    private TrainingAdjustmentFeedbackRepository trainingAdjustmentFeedbackRepository;

    @Mock private pl.strava.analizator.domain.port.WorkoutExecutionRepository executionRepository;

    @InjectMocks
    private TrainingPlanService service;

    @org.junit.jupiter.api.BeforeEach
    void todayNotRolledUpYet() {
        org.mockito.Mockito.lenient().when(dailyMetricRepository.findNumericValue(any(), eq("training_load_coverage"))).thenReturn(Optional.empty());
    }

    @Test
    void getPlans_returnsPlansInRange() {
        LocalDate from = LocalDate.of(2025, 1, 6);
        LocalDate to = LocalDate.of(2025, 1, 12);

        TrainingPlan plan1 = buildPlan(from, BigDecimal.valueOf(80));
        TrainingPlan plan2 = buildPlan(from.plusDays(2), BigDecimal.valueOf(100));
        when(trainingPlanRepository.findByDateRange(from, to)).thenReturn(List.of(plan1, plan2));

        List<TrainingPlanDto> result = service.getPlans(from, to);

        assertThat(result).hasSize(2);
        assertThat(result.get(0).getPlannedTss()).isEqualByComparingTo(BigDecimal.valueOf(80));
        assertThat(result.get(1).getPlannedTss()).isEqualByComparingTo(BigDecimal.valueOf(100));
    }

    @Test
    void getPlans_includesResolvedSessionRole() {
        LocalDate day = LocalDate.of(2025, 1, 6);
        TrainingPlan plan = buildPlan(day, BigDecimal.valueOf(90));
        when(trainingPlanRepository.findByDateRange(day, day)).thenReturn(List.of(plan));

        List<TrainingPlanDto> result = service.getPlans(day, day);

        assertThat(result).hasSize(1);
        assertThat(result.getFirst().getSessionRole()).isEqualTo("ENDURANCE");
    }

    @Test
    void getPrograms_includesWeeklyObjectives() {
        UUID programId = UUID.randomUUID();
        TrainingPlanProgram program = TrainingPlanProgram.builder()
                .id(programId)
                .name("BUILD_BASE 2w")
                .goal(ProgramGoal.BUILD_BASE)
                .goalPriority(GoalPriority.B)
                .startDate(LocalDate.of(2025, 1, 6))
                .endDate(LocalDate.of(2025, 1, 19))
                .targetWeeklyTss(BigDecimal.valueOf(400))
                .generatedBy("auto")
                .build();
        when(programRepository.findAll()).thenReturn(List.of(program));
        when(trainingPlanRepository.findByProgramId(programId)).thenReturn(List.of(
                buildPlan(LocalDate.of(2025, 1, 7), BigDecimal.valueOf(90)),
                buildPlan(LocalDate.of(2025, 1, 11), BigDecimal.valueOf(140))
        ));

        List<TrainingPlanProgramDto> result = service.getPrograms();

        assertThat(result).hasSize(1);
        assertThat(result.get(0).getWeeklyObjectives()).hasSize(2);
        assertThat(result.get(0).getWeeklyObjectives().get(0).getObjectiveType()).isEqualTo("BASE_ENDURANCE");
        assertThat(result.get(0).getWeeklyObjectives().get(0).getPlannedTss()).isEqualByComparingTo(BigDecimal.valueOf(230));
        assertThat(result.get(0).getWeeklyObjectives().get(0).getFuelingLabel()).isEqualTo("Dowóz na długi tlen");
    }

    @Test
    void getPrograms_includesGoalScorecardsForActualWork() {
        UUID programId = UUID.randomUUID();
        LocalDate weekStart = LocalDate.of(2025, 1, 6);
        TrainingPlanProgram program = TrainingPlanProgram.builder()
                .id(programId)
                .name("BUILD_PEAK 1w")
                .goal(ProgramGoal.BUILD_PEAK)
                .goalPriority(GoalPriority.A)
                .startDate(weekStart)
                .endDate(weekStart.plusDays(6))
                .targetWeeklyTss(BigDecimal.valueOf(180))
                .generatedBy("auto")
                .build();
        TrainingPlan thresholdPlan = TrainingPlan.builder()
                .id(UUID.randomUUID())
                .date(weekStart.plusDays(1))
                .plannedType("THRESHOLD")
                .plannedTss(BigDecimal.valueOf(100))
                .plannedDurationMin(60)
                .status(TrainingPlanStatus.PLANNED)
                .programId(programId)
                .build();
        TrainingPlan endurancePlan = TrainingPlan.builder()
                .id(UUID.randomUUID())
                .date(weekStart.plusDays(5))
                .plannedType("ENDURANCE")
                .plannedTss(BigDecimal.valueOf(80))
                .plannedDurationMin(90)
                .status(TrainingPlanStatus.PLANNED)
                .programId(programId)
                .build();
        when(programRepository.findAll()).thenReturn(List.of(program));
        when(trainingPlanRepository.findByProgramId(programId)).thenReturn(List.of(thresholdPlan, endurancePlan));

        UUID thresholdActivityId = UUID.randomUUID();
        UUID enduranceActivityId = UUID.randomUUID();
        when(activityRepository.findByStartedAtBetween(any(), any())).thenReturn(List.of(
                Activity.builder().deviceWatts(true)
                        .id(thresholdActivityId)
                        .name("Threshold Ride")
                        .sportType("Ride")
                        .startedAt(weekStart.plusDays(1).atTime(8, 0).atOffset(ZoneOffset.UTC))
                        .movingTimeSec(62 * 60)
                        .distanceM(BigDecimal.valueOf(36000))
                        .build(),
                Activity.builder().deviceWatts(true)
                        .id(enduranceActivityId)
                        .name("Long Endurance")
                        .sportType("Ride")
                        .startedAt(weekStart.plusDays(5).atTime(9, 0).atOffset(ZoneOffset.UTC))
                        .movingTimeSec(95 * 60)
                        .distanceM(BigDecimal.valueOf(65000))
                        .build()
        ));
        when(activityMetricRepository.findNumericValues(List.of(thresholdActivityId, enduranceActivityId), "training_stress_score"))
                .thenReturn(Map.of(
                        thresholdActivityId, BigDecimal.valueOf(95),
                        enduranceActivityId, BigDecimal.valueOf(75)));

        TrainingGoalScorecardDto scorecard = service.getPrograms().getFirst().getGoalScorecards().getFirst();

        assertThat(scorecard.getPlannedTss()).isEqualByComparingTo(BigDecimal.valueOf(180));
        assertThat(scorecard.getActualTss()).isEqualByComparingTo(BigDecimal.valueOf(170));
        assertThat(scorecard.getPlannedQualityDays()).isEqualTo(1);
        assertThat(scorecard.getCompletedQualityDays()).isEqualTo(0);
        assertThat(scorecard.getGoalFocusLabel()).isEqualTo("Budowa progu");
        assertThat(scorecard.getGoalFocusRole()).isEqualTo("THRESHOLD_QUALITY");
        assertThat(scorecard.getPlannedGoalSessions()).isEqualTo(1);
        assertThat(scorecard.getCompletedGoalSessions()).isEqualTo(0);
        assertThat(scorecard.getGoalExecutionScore()).isNull();
        assertThat(scorecard.getGoalExecutionStatus()).isEqualTo("UNKNOWN");
        assertThat(scorecard.getAvgExecutionScore()).isNull();
        assertThat(scorecard.isOnTrack()).isFalse();
    }

    @Test
    void createPlan_withTemplate_resolvesName() {
        UUID templateId = UUID.randomUUID();
        WorkoutTemplate template = WorkoutTemplate.builder()
                .id(templateId)
                .name("Sweet Spot 2×20")
                .category(WorkoutCategory.SWEET_SPOT)
                .targetTss(BigDecimal.valueOf(75))
                .targetDurationMin(90)
                .relativeEffort(7)
                .steps(List.of())
                .createdBy("system")
                .build();
        when(workoutTemplateRepository.findById(templateId)).thenReturn(Optional.of(template));
        when(trainingPlanRepository.save(any(TrainingPlan.class))).thenAnswer(inv -> {
            TrainingPlan p = inv.getArgument(0);
            return TrainingPlan.builder()
                    .id(UUID.randomUUID())
                    .date(p.getDate())
                    .plannedType(p.getPlannedType())
                    .plannedTss(p.getPlannedTss())
                    .plannedDurationMin(p.getPlannedDurationMin())
                    .plannedDescription(p.getPlannedDescription())
                    .workoutTemplateId(p.getWorkoutTemplateId())
                    .status(p.getStatus())
                    .build();
        });

        CreateTrainingPlanRequest request = CreateTrainingPlanRequest.builder()
                .date(LocalDate.of(2025, 1, 6))
                .workoutTemplateId(templateId)
                .build();

        TrainingPlanDto result = service.createPlan(request);

        assertThat(result.getPlannedType()).isEqualTo("SWEET_SPOT");
        assertThat(result.getPlannedTss()).isEqualByComparingTo(BigDecimal.valueOf(75));
        assertThat(result.getPlannedDurationMin()).isEqualTo(90);
        assertThat(result.getPlannedDescription()).isEqualTo("Sweet Spot 2×20");
        assertThat(result.getWorkoutTemplateName()).isEqualTo("Sweet Spot 2×20");
    }

    @Test
    void createPlan_persistsScaledImmutableSnapshotAndPlanningThresholds() {
        UUID templateId = UUID.randomUUID();
        List<WorkoutStep> templateSteps = List.of(
                WorkoutStep.builder().type("steady").durationSec(600)
                        .powerPctFtpLow(88).powerPctFtpHigh(93).build());
        List<WorkoutStep> scaledSteps = List.of(
                WorkoutStep.builder().type("steady").durationSec(900)
                        .powerPctFtpLow(88).powerPctFtpHigh(93).build());
        WorkoutTemplate template = WorkoutTemplate.builder()
                .id(templateId)
                .revision(3)
                .name("Sweet Spot snapshot")
                .category(WorkoutCategory.SWEET_SPOT)
                .targetDurationMin(10)
                .relativeEffort(7)
                .steps(templateSteps)
                .createdBy("system")
                .build();
        when(workoutTemplateRepository.findById(templateId)).thenReturn(Optional.of(template));
        when(athleteProfileRepository.findFirst()).thenReturn(Optional.of(AthleteProfile.builder()
                .ftpWatts((short) 286)
                .lthrBpm((short) 171)
                .maxHrBpm((short) 188)
                .restingHrBpm((short) 48)
                .build()));
        when(trainingPlanRepository.save(any(TrainingPlan.class))).thenAnswer(invocation ->
                ((TrainingPlan) invocation.getArgument(0)).toBuilder().id(UUID.randomUUID()).build());

        service.createPlan(CreateTrainingPlanRequest.builder()
                .date(LocalDate.of(2026, 9, 3))
                .workoutTemplateId(templateId)
                .plannedDurationMin(15)
                .scaledSteps(scaledSteps.stream().map(WorkoutStepInputDto::fromDomain).toList())
                .build());

        ArgumentCaptor<TrainingPlan> captor = ArgumentCaptor.forClass(TrainingPlan.class);
        verify(trainingPlanRepository).save(captor.capture());
        TrainingPlan scheduled = captor.getValue();
        assertThat(scheduled.getWorkoutTemplateRevision()).isEqualTo(3);
        assertThat(scheduled.getWorkoutNameSnapshot()).isEqualTo("Sweet Spot snapshot");
        assertThat(scheduled.getWorkoutStepsSnapshot()).containsExactlyElementsOf(scaledSteps);
        assertThat(scheduled.getWorkoutStepsSnapshot()).isNotSameAs(scaledSteps);
        // 15 min at sweet spot, not the template's 10 min load
        assertThat(scheduled.getPlannedTss()).isEqualByComparingTo(WorkoutTemplateService.stepsTss(scaledSteps));
        assertThat(scheduled.getPlannedTss()).isGreaterThan(java.math.BigDecimal.valueOf(15));
        assertThat(scheduled.getFtpWatts()).isEqualTo(286);
        assertThat(scheduled.getLthrBpm()).isEqualTo(171);
        assertThat(scheduled.getMaxHrBpm()).isEqualTo(188);
        assertThat(scheduled.getRestingHrBpm()).isEqualTo(48);
    }

    @Test
    void createPlan_withoutTemplate_usesRawFields() {
        when(trainingPlanRepository.save(any(TrainingPlan.class))).thenAnswer(inv -> {
            TrainingPlan p = inv.getArgument(0);
            return TrainingPlan.builder()
                    .id(UUID.randomUUID())
                    .date(p.getDate())
                    .plannedType(p.getPlannedType())
                    .plannedTss(p.getPlannedTss())
                    .plannedDurationMin(p.getPlannedDurationMin())
                    .plannedDescription(p.getPlannedDescription())
                    .status(p.getStatus())
                    .build();
        });

        CreateTrainingPlanRequest request = CreateTrainingPlanRequest.builder()
                .date(LocalDate.of(2025, 1, 6))
                .plannedType("ENDURANCE")
                .plannedTss(BigDecimal.valueOf(60))
                .plannedDurationMin(120)
                .plannedDescription("Easy ride")
                .build();

        TrainingPlanDto result = service.createPlan(request);

        assertThat(result.getPlannedType()).isEqualTo("ENDURANCE");
        assertThat(result.getPlannedTss()).isEqualByComparingTo(BigDecimal.valueOf(60));
        assertThat(result.getPlannedDescription()).isEqualTo("Easy ride");
        assertThat(result.getWorkoutTemplateName()).isNull();
    }

    @Test
    void updateStatus_changesStatus() {
        UUID id = UUID.randomUUID();

        service.updateStatus(id, TrainingPlanStatus.COMPLETED);

        verify(trainingPlanRepository).updateStatus(id, TrainingPlanStatus.COMPLETED);
    }

    @Test
    void recordAdjustmentFeedback_aSecondAnswerReplacesTheFirst() {
        UUID planId = UUID.randomUUID();
        LocalDate date = LocalDate.of(2025, 1, 7);
        TrainingAdjustmentFeedback first = feedback("LIGHTEN", AdjustmentFeedbackDecision.ACCEPTED).toBuilder().date(date).planId(planId).build();
        when(trainingAdjustmentFeedbackRepository.findByDateBetween(date, date)).thenReturn(List.of(first));

        service.recordAdjustmentFeedback(RecordAdjustmentFeedbackRequest.builder().date(date).planId(planId)
                .suggestionType("LIGHTEN").feedback("REJECTED").build());

        ArgumentCaptor<TrainingAdjustmentFeedback> captor = ArgumentCaptor.forClass(TrainingAdjustmentFeedback.class);
        verify(trainingAdjustmentFeedbackRepository).save(captor.capture());
        assertThat(captor.getValue().getId()).isEqualTo(first.getId());
        assertThat(captor.getValue().getDecision()).isEqualTo(AdjustmentFeedbackDecision.REJECTED);
    }

    @Test
    void recordAdjustmentFeedback_savesFeedbackEntry() {
        UUID planId = UUID.randomUUID();
        RecordAdjustmentFeedbackRequest request = RecordAdjustmentFeedbackRequest.builder()
                .date(LocalDate.of(2025, 1, 7))
                .planId(planId)
                .suggestionType("LIGHTEN")
                .suggestionTitle("Zdejmij intensywność")
                .feedback("ACCEPTED")
                .build();

        service.recordAdjustmentFeedback(request);

        ArgumentCaptor<TrainingAdjustmentFeedback> captor = ArgumentCaptor.forClass(TrainingAdjustmentFeedback.class);
        verify(trainingAdjustmentFeedbackRepository).save(captor.capture());
        assertThat(captor.getValue().getPlanId()).isEqualTo(planId);
        assertThat(captor.getValue().getSuggestionType()).isEqualTo("LIGHTEN");
        assertThat(captor.getValue().getDecision()).isEqualTo(AdjustmentFeedbackDecision.ACCEPTED);
    }

    @Test
    void getCoachMemory_summarizesAcceptedAndRejectedPreferences() {
        when(trainingAdjustmentFeedbackRepository.findByCreatedAtAfter(any())).thenReturn(List.of(
                feedback("LIGHTEN", AdjustmentFeedbackDecision.ACCEPTED),
                feedback("LIGHTEN", AdjustmentFeedbackDecision.ACCEPTED),
                feedback("LIGHTEN", AdjustmentFeedbackDecision.REJECTED),
                feedback("SHIFT", AdjustmentFeedbackDecision.REJECTED),
                feedback("SHIFT", AdjustmentFeedbackDecision.REJECTED)
        ));

        CoachMemorySummaryDto summary = service.getCoachMemory();

        assertThat(summary.getPreferences()).hasSize(2);
        assertThat(summary.getPreferences().getFirst().getSuggestionType()).isEqualTo("LIGHTEN");
        assertThat(summary.getPreferences().getFirst().getAcceptedCount()).isEqualTo(2);
        assertThat(summary.getPreferences().getFirst().getRejectedCount()).isEqualTo(1);
        assertThat(summary.getCoachNote()).contains("LIGHTEN");
        assertThat(summary.getCoachNote()).contains("SHIFT");
    }

    @Test
    void getCalendarView_keepsEverySessionAndDoesNotReuseUnlinkedActivity() {
        LocalDate date = LocalDate.of(2025, 1, 6);
        UUID activityId = UUID.randomUUID();
        TrainingPlan morning = buildPlan(date, BigDecimal.valueOf(30)).toBuilder().actualActivityId(activityId).build();
        TrainingPlan evening = buildPlan(date, BigDecimal.valueOf(40));
        Activity activity = Activity.builder().deviceWatts(true).id(activityId).name("Morning Ride").sportType("Ride")
                .startedAt(date.atTime(8, 0).atOffset(ZoneOffset.UTC)).movingTimeSec(1800).build();
        when(trainingPlanRepository.findByDateRange(date, date)).thenReturn(List.of(morning, evening));
        when(activityRepository.findByStartedAtBetween(any(), any())).thenReturn(List.of(activity));
        when(activityMetricRepository.findNumericValues(List.of(activityId), "training_stress_score")).thenReturn(Map.of(activityId, BigDecimal.valueOf(30)));

        CalendarDayDto day = service.getCalendarView(date, date).getFirst();

        assertThat(day.getSessions()).hasSize(2);
        assertThat(day.getSessions().get(0).getActual().getId()).isEqualTo(activityId);
        assertThat(day.getSessions().get(1).getActual()).isNull();
        assertThat(day.getActivities()).hasSize(1);
    }

    @Test
    void getCalendarView_doesNotProjectFitnessFromMissingBaseline() {
        LocalDate date = LocalDate.now(clock).plusDays(1);
        when(trainingPlanRepository.findByDateRange(date, date)).thenReturn(List.of(buildPlan(date, BigDecimal.TEN)));
        assertThat(service.getCalendarView(date, date).getFirst().getProjection()).isNull();
    }

    @Test
    void getCalendarView_mergesPlannedAndActual() {
        LocalDate from = LocalDate.of(2025, 1, 6);
        LocalDate to = LocalDate.of(2025, 1, 8);

        TrainingPlan plan = buildPlan(from, BigDecimal.valueOf(80));
        when(trainingPlanRepository.findByDateRange(from, to)).thenReturn(List.of(plan));

        UUID activityId = UUID.randomUUID();
        Activity activity = Activity.builder().deviceWatts(true)
                .id(activityId)
                .name("Morning Ride")
                .sportType("Ride")
                .startedAt(from.atTime(8, 0).atOffset(ZoneOffset.UTC))
                .movingTimeSec(3600)
                .distanceM(BigDecimal.valueOf(40000))
                .build();
        when(activityRepository.findByStartedAtBetween(any(), any())).thenReturn(List.of(activity));
        when(activityMetricRepository.findNumericValues(List.of(activityId), "training_stress_score"))
                .thenReturn(Map.of(activityId, BigDecimal.valueOf(85)));

        List<CalendarDayDto> result = service.getCalendarView(from, to);

        assertThat(result).hasSize(3);

        CalendarDayDto day1 = result.get(0);
        assertThat(day1.getDate()).isEqualTo(from);
        assertThat(day1.getPlanned()).isNotNull();
        assertThat(day1.getActual()).isNotNull();
        assertThat(day1.getActual().getName()).isEqualTo("Morning Ride");
        assertThat(day1.getCompliance()).isNotNull();
        assertThat(day1.getCompliance()).isCloseTo(106.25, org.assertj.core.data.Offset.offset(0.01));
        assertThat(day1.getExecution()).isNotNull();
        assertThat(day1.getExecution().getOutcome()).isEqualTo("UNKNOWN");
        assertThat(day1.getExecution().getScore()).isNull();

        CalendarDayDto day3 = result.get(2);
        assertThat(day3.getPlanned()).isNull();
        assertThat(day3.getActual()).isNull();
    }

    @Test
    void getCalendarView_doesNotChooseArbitrarilyWhenTwoActivitiesShareTheDate() {
        LocalDate day = LocalDate.of(2025, 1, 6);
        TrainingPlan plan = buildPlan(day, BigDecimal.valueOf(80));
        Activity first = Activity.builder().deviceWatts(true).id(UUID.randomUUID()).name("Morning Ride").sportType("Ride")
                .startedAt(day.atTime(8, 0).atOffset(ZoneOffset.UTC)).movingTimeSec(3600).build();
        Activity second = Activity.builder().deviceWatts(true).id(UUID.randomUUID()).name("Evening Ride").sportType("Ride")
                .startedAt(day.atTime(18, 0).atOffset(ZoneOffset.UTC)).movingTimeSec(3000).build();
        when(trainingPlanRepository.findByDateRange(day, day)).thenReturn(List.of(plan));
        when(activityRepository.findByStartedAtBetween(any(), any())).thenReturn(List.of(first, second));
        when(activityMetricRepository.findNumericValues(any(), eq("training_stress_score"))).thenReturn(Map.of());

        CalendarDayDto result = service.getCalendarView(day, day).getFirst();

        assertThat(result.getActual()).isNull();
        assertThat(result.getCompliance()).isNull();
    }

    @Test
    void getCalendarView_usesExplicitActivityLinkAmongSameDayCandidates() {
        LocalDate day = LocalDate.of(2025, 1, 6);
        UUID linkedId = UUID.randomUUID();
        TrainingPlan plan = buildPlan(day, BigDecimal.valueOf(80)).toBuilder().actualActivityId(linkedId).build();
        Activity first = Activity.builder().deviceWatts(true).id(UUID.randomUUID()).name("Morning Ride").sportType("Ride")
                .startedAt(day.atTime(8, 0).atOffset(ZoneOffset.UTC)).movingTimeSec(3600).build();
        Activity linked = Activity.builder().deviceWatts(true).id(linkedId).name("Planned Ride").sportType("VirtualRide")
                .startedAt(day.atTime(18, 0).atOffset(ZoneOffset.UTC)).movingTimeSec(3600).build();
        when(trainingPlanRepository.findByDateRange(day, day)).thenReturn(List.of(plan));
        when(activityRepository.findByStartedAtBetween(any(), any())).thenReturn(List.of(first, linked));
        when(activityMetricRepository.findNumericValues(any(), eq("training_stress_score")))
                .thenReturn(Map.of(linkedId, BigDecimal.valueOf(80)));

        CalendarDayDto result = service.getCalendarView(day, day).getFirst();

        assertThat(result.getActual().getId()).isEqualTo(linkedId);
        assertThat(result.getActual().getName()).isEqualTo("Planned Ride");
    }

    @Test
    void getCalendarView_showsAPlanRiddenOnAnotherDayAndDoesNotLendItsRide() {
        // Monday's plan ridden on Tuesday: Monday shows the ride, Tuesday's own plan does not take it by date
        LocalDate monday = LocalDate.of(2025, 1, 6);
        LocalDate tuesday = monday.plusDays(1);
        UUID rideId = UUID.randomUUID();
        TrainingPlan mondayPlan = buildPlan(monday, BigDecimal.valueOf(60)).toBuilder().actualActivityId(rideId).build();
        TrainingPlan tuesdayPlan = buildPlan(tuesday, BigDecimal.valueOf(40)).toBuilder().id(UUID.randomUUID()).build();
        Activity ride = Activity.builder().deviceWatts(true).id(rideId).name("Indoor").sportType("VirtualRide")
                .startedAt(tuesday.atTime(18, 0).atOffset(ZoneOffset.UTC)).movingTimeSec(3600).build();
        when(trainingPlanRepository.findByDateRange(monday, tuesday)).thenReturn(List.of(mondayPlan, tuesdayPlan));
        when(activityRepository.findByStartedAtBetween(any(), any())).thenReturn(List.of(ride));
        when(activityMetricRepository.findNumericValues(any(), eq("training_stress_score"))).thenReturn(Map.of(rideId, BigDecimal.valueOf(60)));

        List<CalendarDayDto> days = service.getCalendarView(monday, tuesday);

        assertThat(days.get(0).getSessions().getFirst().getActual().getId()).isEqualTo(rideId);
        assertThat(days.get(1).getSessions().getFirst().getActual()).isNull();
    }

    @Test
    void getCalendarView_aLinkedRideAfterTheRangeStillCarriesItsTss() {
        LocalDate sunday = LocalDate.of(2025, 1, 5);
        UUID rideId = UUID.randomUUID();
        TrainingPlan plan = buildPlan(sunday, BigDecimal.valueOf(60)).toBuilder().actualActivityId(rideId).build();
        Activity ride = Activity.builder().deviceWatts(true).id(rideId).name("Poniedziałek").sportType("Ride")
                .startedAt(sunday.plusDays(1).atTime(18, 0).atOffset(ZoneOffset.UTC)).movingTimeSec(3600).build();
        when(trainingPlanRepository.findByDateRange(sunday, sunday)).thenReturn(List.of(plan));
        when(activityRepository.findByStartedAtBetween(any(), any())).thenReturn(List.of());
        when(activityRepository.findById(rideId)).thenReturn(Optional.of(ride));
        when(activityMetricRepository.findNumericValues(any(), eq("training_stress_score"))).thenReturn(Map.of(rideId, BigDecimal.valueOf(60)));

        CalendarDayDto day = service.getCalendarView(sunday, sunday).getFirst();

        assertThat(day.getSessions().getFirst().getActual().getTss()).isEqualByComparingTo("60");
        assertThat(day.getCompliance()).isEqualTo(100.0);
    }

    @Test
    void getCalendarView_dateFallbackSkipsWalksAndRidesLinkedOutsideTheRange() {
        LocalDate day = LocalDate.of(2025, 1, 6);
        TrainingPlan plan = buildPlan(day, BigDecimal.valueOf(60));
        Activity walk = Activity.builder().id(UUID.randomUUID()).name("Spacer").sportType("Walk")
                .startedAt(day.atTime(9, 0).atOffset(ZoneOffset.UTC)).movingTimeSec(1800).build();
        Activity ride = Activity.builder().deviceWatts(true).id(UUID.randomUUID()).name("Jazda").sportType("Ride")
                .startedAt(day.atTime(17, 0).atOffset(ZoneOffset.UTC)).movingTimeSec(3600).build();
        when(trainingPlanRepository.findByDateRange(day, day)).thenReturn(List.of(plan));
        when(activityRepository.findByStartedAtBetween(any(), any())).thenReturn(List.of(walk, ride));
        when(activityMetricRepository.findNumericValues(any(), eq("training_stress_score"))).thenReturn(Map.of());

        // the walk is not a candidate: the one ride is the plan's
        assertThat(service.getCalendarView(day, day).getFirst().getSessions().getFirst().getActual().getId()).isEqualTo(ride.getId());

        // the ride belongs to a plan of the day before (outside the fetched range): not lent
        when(executionRepository.isActivityLinked(ride.getId())).thenReturn(true);
        assertThat(service.getCalendarView(day, day).getFirst().getSessions().getFirst().getActual()).isNull();
    }

    @Test
    void getCalendarView_doesNotInferIntervalExecutionFromSimilarTotals() {
        LocalDate day = LocalDate.of(2025, 1, 6);
        TrainingPlan plan = TrainingPlan.builder()
                .id(UUID.randomUUID())
                .date(day)
                .plannedType("THRESHOLD")
                .plannedTss(BigDecimal.valueOf(100))
                .plannedDurationMin(60)
                .plannedDescription("Threshold session")
                .status(TrainingPlanStatus.PLANNED)
                .createdAt(OffsetDateTime.now())
                .build();
        when(trainingPlanRepository.findByDateRange(day, day)).thenReturn(List.of(plan));

        UUID activityId = UUID.randomUUID();
        Activity activity = Activity.builder().deviceWatts(true)
                .id(activityId)
                .name("Threshold Ride")
                .sportType("Ride")
                .startedAt(day.atTime(8, 0).atOffset(ZoneOffset.UTC))
                .movingTimeSec(62 * 60)
                .distanceM(BigDecimal.valueOf(35000))
                .build();
        when(activityRepository.findByStartedAtBetween(any(), any())).thenReturn(List.of(activity));
        when(activityMetricRepository.findNumericValues(List.of(activityId), "training_stress_score"))
                .thenReturn(Map.of(activityId, BigDecimal.valueOf(95)));

        CalendarDayDto result = service.getCalendarView(day, day).getFirst();

        assertThat(result.getExecution()).isNotNull();
        assertThat(result.getExecution().getOutcome()).isEqualTo("UNKNOWN");
        assertThat(result.getExecution().isStimulusMatch()).isFalse();
        assertThat(result.getExecution().getScore()).isNull();
    }

    @Test
    void getCalendarView_marksEnduranceRideAsTooHardWhenActualStimulusOvershoots() {
        LocalDate day = LocalDate.of(2025, 1, 6);
        TrainingPlan plan = buildPlan(day, BigDecimal.valueOf(80));
        when(trainingPlanRepository.findByDateRange(day, day)).thenReturn(List.of(plan));

        UUID activityId = UUID.randomUUID();
        Activity activity = Activity.builder().deviceWatts(true)
                .id(activityId)
                .name("Race pace ride")
                .sportType("Ride")
                .startedAt(day.atTime(8, 0).atOffset(ZoneOffset.UTC))
                .movingTimeSec(75 * 60)
                .distanceM(BigDecimal.valueOf(50000))
                .build();
        when(activityRepository.findByStartedAtBetween(any(), any())).thenReturn(List.of(activity));
        when(activityMetricRepository.findNumericValues(List.of(activityId), "training_stress_score"))
                .thenReturn(Map.of(activityId, BigDecimal.valueOf(110)));

        CalendarDayDto result = service.getCalendarView(day, day).getFirst();

        assertThat(result.getExecution()).isNotNull();
        assertThat(result.getExecution().getOutcome()).isEqualTo("TOO_HARD");
        assertThat(result.getExecution().isStimulusMatch()).isFalse();
        assertThat(result.getExecution().getLabel()).isEqualTo("Ponad plan");
        assertThat(result.getExecution().getScore()).isNull();
    }

    @Test
    void getCalendarView_enrichesAdjustmentWithCoachMemoryHint() {
        LocalDate futureDate = LocalDate.now().plusDays(1);
        LocalDate today = LocalDate.now();
        TrainingPlan plan = buildPlan(futureDate, BigDecimal.valueOf(90));
        when(trainingPlanRepository.findByDateRange(futureDate, futureDate)).thenReturn(List.of(plan));
        when(trainingPlanRepository.findByDateRange(today, futureDate)).thenReturn(List.of(plan));
        when(activityRepository.findByStartedAtBetween(any(), any())).thenReturn(List.of());
        when(dailyMetricRepository.findNumericValue(eq(today), eq("ctl"))).thenReturn(Optional.of(BigDecimal.valueOf(60)));
        when(dailyMetricRepository.findNumericValue(eq(today), eq("atl"))).thenReturn(Optional.of(BigDecimal.valueOf(95)));
        when(trainingAdjustmentFeedbackRepository.findByCreatedAtAfter(any())).thenReturn(List.of(
                feedback("LIGHTEN", AdjustmentFeedbackDecision.ACCEPTED),
                feedback("LIGHTEN", AdjustmentFeedbackDecision.ACCEPTED),
                feedback("LIGHTEN", AdjustmentFeedbackDecision.ACCEPTED)
        ));

        CalendarDayDto day = service.getCalendarView(futureDate, futureDate).getFirst();

        assertThat(day.getAdjustment()).isNotNull();
        assertThat(day.getAdjustment().getType()).isEqualTo("LIGHTEN");
        assertThat(day.getAdjustment().getMemoryHint()).contains("zwykle akceptujesz");
    }

    @Test
    void getCalendarView_doesNotUseCurrentTemplateAndFtpToReviewHistoricalSession() {
        LocalDate day = LocalDate.of(2025, 1, 6);
        UUID templateId = UUID.randomUUID();
        TrainingPlan plan = TrainingPlan.builder()
                .id(UUID.randomUUID())
                .date(day)
                .plannedType("THRESHOLD")
                .plannedTss(BigDecimal.valueOf(95))
                .plannedDurationMin(60)
                .plannedDescription("Threshold build")
                .workoutTemplateId(templateId)
                .status(TrainingPlanStatus.PLANNED)
                .createdAt(OffsetDateTime.now())
                .build();
        when(trainingPlanRepository.findByDateRange(day, day)).thenReturn(List.of(plan));
        when(workoutTemplateRepository.findById(templateId)).thenReturn(Optional.of(WorkoutTemplate.builder()
                .id(templateId)
                .name("Threshold build")
                .category(WorkoutCategory.THRESHOLD)
                .targetTss(BigDecimal.valueOf(95))
                .targetDurationMin(60)
                .relativeEffort(8)
                .intensityFactor(BigDecimal.valueOf(0.95))
                .steps(List.of(
                        WorkoutStep.builder().type("warmup").durationSec(600).powerPctFtpLow(55).powerPctFtpHigh(70).build(),
                        WorkoutStep.builder().type("interval").repeat(3).onDurationSec(480).onPowerPctFtpLow(95).onPowerPctFtpHigh(100).offDurationSec(180).offPowerPctFtpLow(55).offPowerPctFtpHigh(65).build()
                ))
                .createdBy("system")
                .build()));
        UUID activityId = UUID.randomUUID();
        int[] powerStream = new int[3600];
        for (int i = 0; i < powerStream.length; i++) {
            powerStream[i] = 170;
        }
        for (int i = 600; i < 1080; i++) {
            powerStream[i] = 270;
        }
        for (int i = 1260; i < 1740; i++) {
            powerStream[i] = 270;
        }
        for (int i = 1920; i < 2400; i++) {
            powerStream[i] = 270;
        }
        Activity activity = Activity.builder().deviceWatts(true)
                .id(activityId)
                .name("Threshold Ride")
                .sportType("Ride")
                .startedAt(day.atTime(8, 0).atOffset(ZoneOffset.UTC))
                .movingTimeSec(60 * 60)
                .powerStream(powerStream)
                .avgPowerW((short) 225)
                .distanceM(BigDecimal.valueOf(32000))
                .build();
        when(activityRepository.findByStartedAtBetween(any(), any())).thenReturn(List.of(activity));
        when(activityMetricRepository.findNumericValues(List.of(activityId), "training_stress_score"))
                .thenReturn(Map.of(activityId, BigDecimal.valueOf(94)));

        CalendarDayDto result = service.getCalendarView(day, day).getFirst();

        assertThat(result.getExecution()).isNotNull();
        assertThat(result.getExecution().getIntervalCompliance()).isNull();
        assertThat(result.getExecution().getZoneCompliance()).isNull();
        assertThat(result.getExecution().getPrimaryLimiter()).isEqualTo("UNKNOWN");
        assertThat(result.getExecution().getDescription()).contains("historycznego");
    }

    @Test
    void getCalendarView_reviewsTheScheduledSnapshotWithItsStoredFtp() {
        LocalDate day = LocalDate.of(2026, 9, 4);
        UUID templateId = UUID.randomUUID();
        WorkoutStep scheduledStep = WorkoutStep.builder().type("interval").repeat(1)
                .onDurationSec(60).onPowerPctFtpLow(95).onPowerPctFtpHigh(100).build();
        TrainingPlan plan = TrainingPlan.builder()
                .id(UUID.randomUUID()).date(day).plannedType("THRESHOLD")
                .plannedTss(BigDecimal.TEN).plannedDurationMin(1)
                .plannedDescription("Snapshot threshold").workoutTemplateId(templateId)
                .workoutStepsSnapshot(List.of(scheduledStep)).ftpWatts(200)
                .status(TrainingPlanStatus.PLANNED).createdAt(OffsetDateTime.now()).build();
        when(trainingPlanRepository.findByDateRange(day, day)).thenReturn(List.of(plan));

        UUID activityId = UUID.randomUUID();
        int[] powerStream = new int[60];
        java.util.Arrays.fill(powerStream, 195);
        Activity activity = Activity.builder().deviceWatts(true).id(activityId).name("Snapshot execution").sportType("Ride")
                .startedAt(day.atTime(8, 0).atOffset(ZoneOffset.UTC)).movingTimeSec(60)
                .powerStream(powerStream).deviceWatts(true)
                .timeStream(java.util.stream.IntStream.range(0, 60).toArray()).avgPowerW((short) 195).build();
        when(activityRepository.findByStartedAtBetween(any(), any())).thenReturn(List.of(activity));
        when(activityMetricRepository.findNumericValues(List.of(activityId), "training_stress_score"))
                .thenReturn(Map.of(activityId, BigDecimal.TEN));

        CalendarDayDto result = service.getCalendarView(day, day).getFirst();

        assertThat(result.getExecution().getIntervalCompliance()).isEqualTo(100.0);
        assertThat(result.getExecution().getZoneCompliance()).isEqualTo(100.0);
    }

    @Test
    void getCalendarView_preservesScheduledWorkoutInsteadOfSilentlySwappingIt() {
        LocalDate tomorrow = LocalDate.now().plusDays(1);
        TrainingPlan plan = buildPlan(tomorrow, BigDecimal.valueOf(140)).toBuilder()
                .plannedType("ENDURANCE").plannedDescription("Long Ride Outdoor").build();
        when(trainingPlanRepository.findByDateRange(tomorrow, tomorrow)).thenReturn(List.of(plan));
        CalendarDayDto result = service.getCalendarView(tomorrow, tomorrow).getFirst();
        assertThat(result.getPlanned().getId()).isEqualTo(plan.getId());
        assertThat(result.getPlanned().getPlannedType()).isEqualTo("ENDURANCE");
        assertThat(result.getPlanned().getPlannedDescription()).isEqualTo("Long Ride Outdoor");
        org.mockito.Mockito.verify(trainingPlanRepository, org.mockito.Mockito.never()).save(any());
    }

    @Test
    void getCalendarView_projectionCountsTodaysPlanBeforeTodaysRide() {
        LocalDate today = LocalDate.now();
        LocalDate tomorrow = today.plusDays(1);
        when(trainingPlanRepository.findByDateRange(today, tomorrow)).thenReturn(List.of(
                buildPlan(today, BigDecimal.valueOf(100)), buildPlan(tomorrow, BigDecimal.valueOf(50))));
        when(activityRepository.findByStartedAtBetween(any(), any())).thenReturn(List.of());
        // today's row already decayed as a rest day (no ride yet)
        when(dailyMetricRepository.findNumericValue(today, "ctl")).thenReturn(Optional.of(BigDecimal.valueOf(68.3)));
        when(dailyMetricRepository.findNumericValue(today, "atl")).thenReturn(Optional.of(BigDecimal.valueOf(64.3)));
        when(dailyMetricRepository.findNumericValue(today.minusDays(1), "ctl")).thenReturn(Optional.of(BigDecimal.valueOf(70)));
        when(dailyMetricRepository.findNumericValue(today.minusDays(1), "atl")).thenReturn(Optional.of(BigDecimal.valueOf(75)));
        when(dailyMetricRepository.findNumericValue(today, "daily_tss")).thenReturn(Optional.of(BigDecimal.ZERO));

        CalendarDayDto projectedDay = service.getCalendarView(today, tomorrow).stream()
                .filter(day -> day.getDate().equals(tomorrow)).findFirst().orElseThrow();

        // tomorrow starts after today's 100 TSS: CTL 70.71, ATL 78.57
        assertThat(projectedDay.getProjection().getProjectedTsb()).isEqualByComparingTo(BigDecimal.valueOf(-7.86));
    }

    @Test
    void getCalendarView_aSkippedPlanGetsNoAdjustment() {
        LocalDate today = LocalDate.now();
        LocalDate tomorrow = today.plusDays(1);
        LocalDate to = today.plusDays(2);
        TrainingPlan skipped = buildPlan(tomorrow, BigDecimal.valueOf(95)).toBuilder().status(TrainingPlanStatus.SKIPPED).build();
        when(trainingPlanRepository.findByDateRange(today, to)).thenReturn(List.of(skipped));
        when(activityRepository.findByStartedAtBetween(any(), any())).thenReturn(List.of());
        // TSB -40: a ridden 95 TSS day would get LIGHTEN
        when(dailyMetricRepository.findNumericValue(today, "ctl")).thenReturn(Optional.of(BigDecimal.valueOf(50)));
        when(dailyMetricRepository.findNumericValue(today, "atl")).thenReturn(Optional.of(BigDecimal.valueOf(90)));

        CalendarDayDto day = service.getCalendarView(today, to).stream().filter(d -> d.getDate().equals(tomorrow)).findFirst().orElseThrow();

        assertThat(day.getAdjustment()).isNull();
    }

    @Test
    void getCalendarView_aHardPlanTodayMakesTomorrowsHardPlanAShiftCandidate() {
        LocalDate today = LocalDate.now();
        LocalDate tomorrow = today.plusDays(1);
        LocalDate to = today.plusDays(2);
        when(trainingPlanRepository.findByDateRange(today, to)).thenReturn(List.of(
                buildPlan(today, BigDecimal.valueOf(90)), buildPlan(tomorrow, BigDecimal.valueOf(90))));
        when(activityRepository.findByStartedAtBetween(any(), any())).thenReturn(List.of());
        when(dailyMetricRepository.findNumericValue(today, "ctl")).thenReturn(Optional.of(BigDecimal.valueOf(70)));
        when(dailyMetricRepository.findNumericValue(today, "atl")).thenReturn(Optional.of(BigDecimal.valueOf(75)));

        CalendarDayDto day = service.getCalendarView(today, to).stream().filter(d -> d.getDate().equals(tomorrow)).findFirst().orElseThrow();

        assertThat(day.getAdjustment()).isNotNull();
        assertThat(day.getAdjustment().getType()).isEqualTo("SHIFT");
    }

    @Test
    void getCalendarView_anAnsweredSuggestionIsNotShownAgain() {
        LocalDate today = LocalDate.now();
        LocalDate tomorrow = today.plusDays(1);
        LocalDate to = today.plusDays(2);
        when(trainingPlanRepository.findByDateRange(today, to)).thenReturn(List.of(
                buildPlan(today, BigDecimal.valueOf(90)), buildPlan(tomorrow, BigDecimal.valueOf(90))));
        when(activityRepository.findByStartedAtBetween(any(), any())).thenReturn(List.of());
        when(dailyMetricRepository.findNumericValue(today, "ctl")).thenReturn(Optional.of(BigDecimal.valueOf(70)));
        when(dailyMetricRepository.findNumericValue(today, "atl")).thenReturn(Optional.of(BigDecimal.valueOf(75)));
        when(trainingAdjustmentFeedbackRepository.findByDateBetween(today, to)).thenReturn(List.of(
                feedback("SHIFT", AdjustmentFeedbackDecision.ACCEPTED).toBuilder().date(tomorrow).build()));

        CalendarDayDto day = service.getCalendarView(today, to).stream().filter(d -> d.getDate().equals(tomorrow)).findFirst().orElseThrow();

        assertThat(day.getAdjustment()).isNull();
    }

    @Test
    void getCalendarView_includesProjectionForFuturePlannedDay() {
        LocalDate today = LocalDate.now();
        LocalDate tomorrow = today.plusDays(1);
        LocalDate to = today.plusDays(2);

        TrainingPlan tomorrowPlan = buildPlan(tomorrow, BigDecimal.valueOf(85));
        when(trainingPlanRepository.findByDateRange(today, to)).thenReturn(List.of(tomorrowPlan));
        when(activityRepository.findByStartedAtBetween(any(), any())).thenReturn(List.of());
        when(dailyMetricRepository.findNumericValue(today, "ctl")).thenReturn(Optional.of(BigDecimal.valueOf(70)));
        when(dailyMetricRepository.findNumericValue(today, "atl")).thenReturn(Optional.of(BigDecimal.valueOf(75)));

        List<CalendarDayDto> result = service.getCalendarView(today, to);

        CalendarDayDto projectedDay = result.stream()
                .filter(day -> day.getDate().equals(tomorrow))
                .findFirst()
                .orElseThrow();

        assertThat(projectedDay.getProjection()).isNotNull();
        assertThat(projectedDay.getProjection().getPlannedTss()).isEqualByComparingTo(BigDecimal.valueOf(85));
        assertThat(projectedDay.getProjection().getProjectedCtl()).isGreaterThan(BigDecimal.valueOf(70));
        assertThat(projectedDay.getProjection().getProjectedTsb()).isEqualByComparingTo(BigDecimal.valueOf(-5.00));
        assertThat(projectedDay.getProjection().getDayType()).isEqualTo("TEMPO");
        assertThat(projectedDay.getAdjustment()).isNull();
    }

    @Test
    void getCalendarView_suggestsAdjustmentWhenProjectedFatigueIsTooDeep() {
        LocalDate today = LocalDate.now();
        LocalDate tomorrow = today.plusDays(1);
        LocalDate to = today.plusDays(2);

        TrainingPlan overloadPlan = buildPlan(tomorrow, BigDecimal.valueOf(110));
        when(trainingPlanRepository.findByDateRange(today, to)).thenReturn(List.of(overloadPlan));
        when(activityRepository.findByStartedAtBetween(any(), any())).thenReturn(List.of());
        when(dailyMetricRepository.findNumericValue(today, "ctl")).thenReturn(Optional.of(BigDecimal.valueOf(70)));
        when(dailyMetricRepository.findNumericValue(today, "atl")).thenReturn(Optional.of(BigDecimal.valueOf(98)));

        List<CalendarDayDto> result = service.getCalendarView(today, to);

        CalendarDayDto projectedDay = result.stream()
                .filter(day -> day.getDate().equals(tomorrow))
                .findFirst()
                .orElseThrow();

        assertThat(projectedDay.getProjection()).isNotNull();
        assertThat(projectedDay.getAdjustment()).isNotNull();
        assertThat(projectedDay.getAdjustment().getType()).isEqualTo("LIGHTEN");
        assertThat(projectedDay.getAdjustment().getTitle()).contains("Zdejmij intensywność");
    }

    private void stubProgramSave() {
        when(programRepository.save(any(TrainingPlanProgram.class))).thenAnswer(inv -> {
            TrainingPlanProgram p = inv.getArgument(0);
            return TrainingPlanProgram.builder()
                    .id(UUID.randomUUID())
                    .name(p.getName())
                    .goal(p.getGoal())
                    .goalPriority(p.getGoalPriority() != null ? p.getGoalPriority() : GoalPriority.B)
                    .startDate(p.getStartDate())
                    .endDate(p.getEndDate())
                    .eventDate(p.getEventDate())
                    .taperStartDate(p.getTaperStartDate())
                    .targetWeeklyTss(p.getTargetWeeklyTss())
                    .targetWeeklyHours(p.getTargetWeeklyHours())
                    .weekdayAvailabilityMinutes(p.getWeekdayAvailabilityMinutes())
                    .weekendAvailabilityMinutes(p.getWeekendAvailabilityMinutes())
                    .preferredLongRideDay(p.getPreferredLongRideDay())
                    .environmentPreference(p.getEnvironmentPreference())
                    .generatedBy(p.getGeneratedBy())
                    .build();
        });
    }

    private void stubPlanSave() {
        when(trainingPlanRepository.save(any(TrainingPlan.class))).thenAnswer(inv -> {
            TrainingPlan p = inv.getArgument(0);
            return TrainingPlan.builder()
                    .id(UUID.randomUUID())
                    .date(p.getDate())
                    .plannedType(p.getPlannedType())
                    .plannedTss(p.getPlannedTss())
                    .plannedDurationMin(p.getPlannedDurationMin())
                    .plannedDescription(p.getPlannedDescription())
                    .programId(p.getProgramId())
                    .workoutTemplateId(p.getWorkoutTemplateId())
                    .targetPowerLowW(p.getTargetPowerLowW())
                    .targetPowerHighW(p.getTargetPowerHighW())
                    .status(p.getStatus())
                    .build();
        });
    }

    private TrainingPlan buildPlan(LocalDate date, BigDecimal tss) {
        return TrainingPlan.builder()
                .id(UUID.randomUUID())
                .date(date)
                .plannedType("ENDURANCE")
                .plannedTss(tss)
                .plannedDurationMin(90)
                .plannedDescription("Endurance ride")
                .status(TrainingPlanStatus.PLANNED)
                .createdAt(OffsetDateTime.now())
                .build();
    }

    private TrainingAdjustmentFeedback feedback(String suggestionType, AdjustmentFeedbackDecision decision) {
        return TrainingAdjustmentFeedback.builder()
                .id(UUID.randomUUID())
                .date(LocalDate.now().minusDays(2))
                .suggestionType(suggestionType)
                .suggestionTitle(suggestionType)
                .decision(decision)
                .createdAt(OffsetDateTime.now().minusDays(2))
                .build();
    }
}
