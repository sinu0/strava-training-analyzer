package pl.strava.analizator.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import pl.strava.analizator.application.dto.CreateTrainingPlanRequest;
import pl.strava.analizator.application.dto.TrainingPlanDto;
import pl.strava.analizator.application.dto.WorkoutStepInputDto;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.model.TrainingPlan;
import pl.strava.analizator.domain.model.TrainingPlanStatus;
import pl.strava.analizator.domain.model.WorkoutCategory;
import pl.strava.analizator.domain.model.WorkoutStep;
import pl.strava.analizator.domain.model.WorkoutTemplate;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.TrainingPlanRepository;
import pl.strava.analizator.domain.port.WorkoutTemplateRepository;

@ExtendWith(MockitoExtension.class)
class TrainingPlanServiceTest {

    @Mock private TrainingPlanRepository trainingPlanRepository;
    @Mock private WorkoutTemplateRepository workoutTemplateRepository;
    @Mock private AthleteProfileRepository athleteProfileRepository;

    @InjectMocks private TrainingPlanService service;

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
    void createPlan_refusesAnImpossibleDuration() {
        for (int minutes : new int[] {-30, 0, 1441}) {
            CreateTrainingPlanRequest request = CreateTrainingPlanRequest.builder()
                    .date(LocalDate.of(2026, 12, 23)).plannedDurationMin(minutes).build();
            org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.createPlan(request))
                    .isInstanceOf(IllegalArgumentException.class);
        }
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
}
