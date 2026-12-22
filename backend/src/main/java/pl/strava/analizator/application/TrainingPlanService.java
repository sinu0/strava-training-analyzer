package pl.strava.analizator.application;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.dto.CreateTrainingPlanRequest;
import pl.strava.analizator.application.dto.TrainingPlanDto;
import pl.strava.analizator.domain.i18n.Lang;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.model.TrainingPlan;
import pl.strava.analizator.domain.model.TrainingPlanStatus;
import pl.strava.analizator.domain.model.TrainingSessionRoleResolver;
import pl.strava.analizator.domain.model.WorkoutStep;
import pl.strava.analizator.domain.model.WorkoutTemplate;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.TrainingPlanRepository;
import pl.strava.analizator.domain.port.WorkoutTemplateRepository;

/** Scheduled workouts: created from a template or by hand, each with its own snapshot. */
@Service
@RequiredArgsConstructor
public class TrainingPlanService {

    private final TrainingPlanRepository trainingPlanRepository;
    private final WorkoutTemplateRepository workoutTemplateRepository;
    private final AthleteProfileRepository athleteProfileRepository;

    public List<TrainingPlanDto> getPlans(LocalDate from, LocalDate to) {
        List<TrainingPlan> plans = trainingPlanRepository.findByDateRange(from, to);
        return plans.stream()
                .map(this::toDto)
                .toList();
    }

    public TrainingPlanDto createPlan(CreateTrainingPlanRequest request) {
        String plannedType = request.getPlannedType();
        BigDecimal plannedTss = request.getPlannedTss();
        Integer plannedDurationMin = request.getPlannedDurationMin();
        String plannedDescription = request.getPlannedDescription();
        WorkoutTemplate template = null;
        if (plannedDurationMin != null && (plannedDurationMin < 1 || plannedDurationMin > 1440)) {
            throw new IllegalArgumentException(Lang.of("Czas treningu musi mieć od 1 do 1440 minut",
                    "The workout must last from 1 to 1440 minutes"));
        }

        if (request.getWorkoutTemplateId() != null) {
            template = workoutTemplateRepository.findById(request.getWorkoutTemplateId())
                    .orElseThrow(() -> new NotFoundException(
                            "Workout template not found: " + request.getWorkoutTemplateId()));
            if (plannedType == null) {
                plannedType = template.getCategory().name();
            }
            if (plannedTss == null) {
                plannedTss = template.getTargetTss();
            }
            if (plannedDurationMin == null) {
                plannedDurationMin = template.getTargetDurationMin();
            }
            if (plannedDescription == null) {
                plannedDescription = template.getName();
            }
        }

        AthleteProfile thresholds = athleteProfileRepository.findFirst().orElse(null);
        List<WorkoutStep> snapshotSteps = request.getScaledSteps() != null
                ? request.getScaledSteps().stream().map(pl.strava.analizator.application.dto.WorkoutStepInputDto::toDomain).toList()
                : template != null && template.getSteps() != null
                        ? List.copyOf(new ArrayList<>(template.getSteps())) : List.of();

        if (request.getScaledSteps() != null && request.getPlannedTss() == null) {
            // a scaled workout's load is its own, not the template's
            BigDecimal scaledTss = WorkoutTemplateService.stepsTss(snapshotSteps);
            if (scaledTss != null) plannedTss = scaledTss;
        }

        TrainingPlan plan = TrainingPlan.builder()
                .date(request.getDate())
                .plannedType(plannedType)
                .plannedTss(plannedTss)
                .plannedDurationMin(plannedDurationMin)
                .plannedDescription(plannedDescription)
                .workoutTemplateId(request.getWorkoutTemplateId())
                .workoutTemplateRevisionId(template != null ? template.getRevisionId() : null)
                .workoutTemplateRevision(template != null ? template.getRevision() : null)
                .workoutNameSnapshot(template != null ? template.getName() : plannedDescription)
                .workoutStepsSnapshot(snapshotSteps)
                .ftpWatts(thresholds != null && thresholds.getFtpWatts() != null
                        ? thresholds.getFtpWatts().intValue() : null)
                .lthrBpm(thresholds != null && thresholds.getLthrBpm() != null
                        ? thresholds.getLthrBpm().intValue() : null)
                .maxHrBpm(thresholds != null && thresholds.getMaxHrBpm() != null
                        ? thresholds.getMaxHrBpm().intValue() : null)
                .restingHrBpm(thresholds != null && thresholds.getRestingHrBpm() != null
                        ? thresholds.getRestingHrBpm().intValue() : null)
                .deliveryMethod("ON_DEVICE")
                .deliveryStatus("READY")
                .activityMatchStatus("UNMATCHED")
                .status(TrainingPlanStatus.PLANNED)
                .notes(request.getNotes())
                .build();

        TrainingPlan saved = trainingPlanRepository.save(plan);
        return toDto(saved);
    }

    public void deletePlan(UUID id) {
        trainingPlanRepository.deleteById(id);
    }

    @Transactional
    public void updateStatus(UUID id, TrainingPlanStatus status) {
        trainingPlanRepository.updateStatus(id, status);
    }

    TrainingPlanDto toDto(TrainingPlan plan) {
        String templateName = plan.getWorkoutNameSnapshot();
        if (templateName == null && plan.getWorkoutTemplateId() != null) {
            templateName = workoutTemplateRepository.findById(plan.getWorkoutTemplateId())
                    .map(WorkoutTemplate::getName)
                    .orElse(null);
        }
        return TrainingPlanDto.fromDomain(plan, templateName, TrainingSessionRoleResolver.fromPlan(plan).name());
    }
}
